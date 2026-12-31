/** Envío de los avisos por correo. Los avisos ya están guardados; aquí solo se vacía la cola. */
import type { MailState, OutgoingMail } from '@/lib/store/types';
import type { Deps } from './deps';
import { button, escapeHtml, FOOT, frame } from './mail-layout';
import { WELCOME_KIND, welcomeContent } from './welcome';

/** Aviso de alta por revisar. Va un solo correo mientras quede alguna pendiente, y el propio correo lo dice. */
export const ACCESS_KIND = 'alta';
const ACCESS_NOTE = 'No te mandaremos más correos de altas hasta que las hayas revisado todas.';

const BATCH = 20;
const GAP_MS = 550;
const MAX_MS = 40_000;

/** La primera frase. Se corta donde empieza otra, para no partir «Marta R.». */
export function subjectOf(body: string): string {
  const [first] = body.split(/(?<=[^\p{Lu}][.?]|\?) (?=[\p{Lu}¿])/u);
  return first.replace(/\.$/, '');
}

export function mailContent(mail: OutgoingMail, origin: string) {
  if (mail.kind === WELCOME_KIND) return welcomeContent(mail, origin);
  const url = `${origin}${mail.href}`;
  const body = mail.kind === ACCESS_KIND ? `${mail.body} ${ACCESS_NOTE}` : mail.body;
  return {
    subject: subjectOf(mail.body),
    text: `${body}\n\nAbrir en Pádel Náutico: ${url}\n\n${FOOT}`,
    html: frame(`<p style="margin:0 0 24px">${escapeHtml(body)}</p>\n${button(url, 'Abrir en Pádel Náutico')}`),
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
