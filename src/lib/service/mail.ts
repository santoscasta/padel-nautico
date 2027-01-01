/** Envío de los avisos por correo. Los avisos ya están guardados; aquí solo se vacía la cola. */
import { FAREWELL_KIND } from '@/lib/domain/farewell';
import type { MailState, OutgoingMail } from '@/lib/store/types';
import type { Deps } from './deps';
import { farewellContent } from './farewell';
import { button, escapeHtml, FOOT, frame } from './mail-layout';
import { WELCOME_KIND, welcomeContent } from './welcome';

/** Aviso de alta por revisar. Va un solo correo mientras quede alguna pendiente, y el propio correo lo dice. */
export const ACCESS_KIND = 'alta';
const ACCESS_NOTE = 'No te mandaremos más correos de altas hasta que las hayas revisado todas.';

const BATCH = 20;
const GAP_MS = 550;
const MAX_MS = 40_000;
/** Tantos fallos seguidos ya no son cosa de un correo: el proveedor está caído. */
const MAX_FAILS = 3;

/** La primera frase. Se corta donde empieza otra, para no partir «Marta R.». */
export function subjectOf(body: string): string {
  const [first] = body.split(/(?<=[^\p{Lu}][.?]|\?) (?=[\p{Lu}¿])/u);
  return first.replace(/\.$/, '');
}

export function mailContent(mail: OutgoingMail, origin: string) {
  if (mail.kind === WELCOME_KIND) return welcomeContent(mail, origin);
  if (mail.kind === FAREWELL_KIND) return farewellContent(mail, origin);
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
 * Vacía la cola de uno en uno, porque el proveedor limita los envíos por segundo. Uno que falla
 * por algo pasajero espera su reintento y sigue el siguiente; si fallan varios seguidos, lo que queda se deja para
 * la próxima vez. Devuelve cuántos ha enviado.
 */
export async function deliverMail(deps: Deps, config: MailConfig): Promise<number> {
  const { pause = wait } = config;
  const stopAt = deps.now() + MAX_MS;
  let sent = 0;
  let fails = 0;
  for (;;) {
    const queue = await deps.store.claimMail(BATCH);
    if (queue.length === 0) return sent;
    for (const [i, mail] of queue.entries()) {
      const state = await sendOne(mail, config);
      await deps.store.mailDone(mail.id, state);
      if (state === 'enviado') sent += 1;
      fails = state === 'pendiente' ? fails + 1 : 0;
      if (fails === MAX_FAILS || deps.now() > stopAt) {
        await deps.store.releaseMail(queue.slice(i + 1).map((left) => left.id));
        return sent;
      }
      await pause(GAP_MS);
    }
  }
}
