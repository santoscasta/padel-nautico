/** Envío de los avisos por correo. Los avisos ya están guardados; aquí solo se vacía la cola. */
import type { MailState, OutgoingMail } from '@/lib/store/types';
import type { Deps } from './deps';

const BATCH = 20;
const GAP_MS = 550;
const MAX_MS = 40_000;
const escape = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

/** La primera frase. Se corta donde empieza otra, para no partir «Marta R.». */
export function subjectOf(body: string): string {
  const [first] = body.split(/(?<=[^\p{Lu}][.?]|\?) (?=[\p{Lu}¿])/u);
  return first.replace(/\.$/, '');
}

export function mailContent(mail: OutgoingMail, origin: string) {
  const url = `${origin}${mail.href}`;
  const foot = 'Puedes dejar de recibir estos correos en tu perfil. Pádel Náutico no reserva pistas ni es una app oficial del club.';
  return {
    subject: subjectOf(mail.body),
    text: `${mail.body}\n\nAbrir en Pádel Náutico: ${url}\n\n${foot}`,
    html: `<div style="font-family:Arial,sans-serif;font-size:17px;line-height:26px;color:#0F2F3D;max-width:480px;margin:0 auto;padding:24px">
<p style="font-size:22px;font-weight:bold;color:#1F6B2E;margin:0 0 16px">Pádel Náutico</p>
<p style="margin:0 0 24px">${escape(mail.body)}</p>
<p style="margin:0 0 32px"><a href="${escape(url)}" style="background:#1F6B2E;color:#fff;padding:14px 20px;border-radius:10px;text-decoration:none;font-weight:bold">Abrir en Pádel Náutico</a></p>
<p style="font-size:14px;line-height:20px;color:#45606B;margin:0">${foot}</p></div>`,
  };
}

type Pause = (ms: number) => Promise<unknown>;
export type MailConfig = Readonly<{ key: string; from: string; origin: string; send?: typeof fetch; pause?: Pause }>;
const wait: Pause = (ms) => new Promise((done) => setTimeout(done, ms));

async function sendOne(mail: OutgoingMail, { key, from, origin, send = fetch }: MailConfig): Promise<MailState> {
  try {
    const response = await send('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', 'idempotency-key': mail.id },
      body: JSON.stringify({ from, to: [mail.email], ...mailContent(mail, origin) }),
    });
    if (response.ok) return 'enviado';
    console.error('[correo] rechazado con estado', response.status);
    return response.status === 429 || response.status >= 500 ? 'pendiente' : 'fallido';
  } catch (e: unknown) {
    console.error('[correo]', e instanceof Error ? e.message : 'fallo de red');
    return 'pendiente';
  }
}

/**
 * Vacía la cola de uno en uno, porque el proveedor limita los envíos por segundo. Si falla por algo pasajero,
 * devuelve a la cola lo que queda y lo deja para la próxima vez. Devuelve cuántos ha enviado.
 */
export async function deliverMail(deps: Deps, config: MailConfig): Promise<number> {
  const { pause = wait } = config;
  const stopAt = deps.now() + MAX_MS;
  let sent = 0;
  for (;;) {
    const queue = await deps.store.claimMail(BATCH);
    if (queue.length === 0) return sent;
    for (const [i, mail] of queue.entries()) {
      const state = await sendOne(mail, config);
      await deps.store.mailDone(mail.id, state);
      if (state === 'enviado') sent += 1;
      if (state === 'pendiente' || deps.now() > stopAt) {
        await Promise.all(queue.slice(i + 1).map((left) => deps.store.mailDone(left.id, 'pendiente')));
        return sent;
      }
      await pause(GAP_MS);
    }
  }
}
