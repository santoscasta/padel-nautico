/** Mensajes entre los jugadores de un partido: hasta cuándo se escribe y qué texto vale. */
import type { Match } from './match';
import { RuleError } from './rule';
import { DAY_MS, HOUR, MATCH_MINUTES, MINUTE, startOf } from './time';

export const MESSAGE_MAX = 500;
/** Se escribe hasta una hora después de acabar el partido. */
const OPEN_AFTER_END_MS = HOUR;
/** Con un aviso sin abrir, los mensajes seguidos no vuelven a sonar hasta pasado este rato. */
export const CHAT_QUIET_MS = 15 * MINUTE;
export const CHAT_KEPT_MS = 30 * DAY_MS;

export const chatClosesAt = (m: Match): number => startOf(m) + MATCH_MINUTES * MINUTE + OPEN_AFTER_END_MS;

/** Por qué ya no se puede escribir, o null si se puede. */
export function chatClosed(m: Match, now: number): string | null {
  if (m.status === 'cancelado') return 'Se ha cancelado el partido. Ya no se pueden enviar mensajes.';
  return now < chatClosesAt(m) ? null : 'El partido ha terminado. Ya no se pueden enviar mensajes.';
}

/** Dirección propia: así un mensaje no sustituye en el móvil a otro aviso del partido que aún no haya sonado. */
export const chatHref = (m: Pick<Match, 'id'>): string => `/app/partidos/${m.id}?tarea=mensajes`;

const CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f]/g;

export function cleanMessage(raw: string): string {
  const text = raw.replace(/\r\n?/g, '\n').replace(CONTROL, '').replace(/\t/g, ' ').replace(/[^\S\n]*\n[^\S\n]*/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!text) throw new RuleError('Escribe un mensaje.');
  if (text.length > MESSAGE_MAX) throw new RuleError(`El mensaje es muy largo. Caben ${MESSAGE_MAX} letras.`);
  return text;
}
