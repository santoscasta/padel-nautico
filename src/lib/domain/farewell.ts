/** La baja: qué motivos se pueden elegir y cuánto vale el enlace del correo. */
import { RuleError } from './rule';
import { DAY_MS } from './time';

export const LEAVE_REASONS = {
  pocos_partidos: 'No encontraba partidos a mi hora',
  nivel: 'Los partidos no eran de mi nivel',
  otro_medio: 'Me organizo por otro lado, como WhatsApp',
  app: 'La app me resultaba complicada o fallaba',
  avisos: 'Recibía demasiados avisos',
  ya_no_juego: 'Ya no juego al pádel en el club',
  otro: 'Otro motivo',
} as const;
export type LeaveReason = keyof typeof LEAVE_REASONS;
export const isLeaveReason = (x: unknown): x is LeaveReason => typeof x === 'string' && Object.hasOwn(LEAVE_REASONS, x);

export const COMMENT_MAX = 500;
/** Cuánto se guarda el correo de quien se ha ido si no se consigue enviar. */
export const FAREWELL_MAIL_MS = DAY_MS;
export const FAREWELL_LINK_DAYS = 30;
export const FAREWELL_LINK_MS = FAREWELL_LINK_DAYS * DAY_MS;
export const LEAVE_KEPT_MS = 365 * DAY_MS;

export const FAREWELL_KIND = 'despedida';
export const farewellHref = (id: string): string => `/baja/${id}`;

/** En una sola línea. Null si no ha escrito nada. */
export function cleanComment(raw: string): string | null {
  const text = raw.replace(/[\s\u0000-\u001f\u007f]+/g, ' ').trim();
  if (text.length > COMMENT_MAX) throw new RuleError(`El comentario es muy largo. Caben ${COMMENT_MAX} letras.`);
  return text || null;
}
