/**
 * Qué avisos suenan en el móvil y con qué texto. En la pantalla bloqueada no salen nombres, motivos ni tanteos,
 * así que el texto del móvil es propio. Lo que no está aquí se queda en la campana.
 */
import { awaiting, type Match } from './match';
import { addDays, clockOf, dayOf, dayShort, HOUR, instant, momentText, startOf } from './time';

/** `starts`: si es urgente, cuándo empieza el partido. */
export type PushDraft = Readonly<{ text: string; starts: number | null }>;

const QUIET_FROM = '22:00';
const QUIET_TO = '08:00';
const URGENT_MS = 12 * HOUR;

export const isQuiet = (ms: number): boolean => clockOf(ms) >= QUIET_FROM || clockOf(ms) < QUIET_TO;
/** El primer momento, desde `ms`, en que ya se puede molestar. */
export const quietEnd = (ms: number): number => {
  if (!isQuiet(ms)) return ms;
  const day = clockOf(ms) >= QUIET_FROM ? addDays(dayOf(ms), 1) : dayOf(ms);
  return instant(day, QUIET_TO);
};
/** Lleva el día: el aviso puede leerse mucho después de escribirse. */
export const turnLimit = (until: number): string => `del ${momentText(until)}`;
export const pushAt = ({ starts }: PushDraft, now: number): number =>
  starts !== null && starts - now < URGENT_MS ? now : quietEnd(now);

const on = (m: Match): string => `${dayShort(m.day)}, ${m.time}`;

const URGENT: ReadonlySet<string> = new Set([
  'baja', 'baja_titular', 'quitado', 'pista', 'sin_pista', 'hora', 'cancelado',
  'turno', 'plaza_libre',
]);
const TEXTS: Readonly<Record<string, (m: Match, to: string) => string>> = {
  completo: (m) => `Ya sois cuatro para el ${on(m)}.`,
  baja: (m) => `Queda una plaza libre en tu partido del ${on(m)}.`,
  baja_titular: (m) => `Revisad la pista del ${on(m)}: el titular se ha dado de baja.`,
  quitado: (m) => `Ha cambiado tu partido del ${on(m)}. Míralo en Pádel Náutico.`,
  reserva: (m) => `Esta noche a las 00:00 se abre la reserva para el ${on(m)}. Te toca reservar.`,
  reserva_abierta: (m) => `La reserva para el ${on(m)} ya está abierta. Resérvala y apúntala en Pádel Náutico.`,
  pista: (m) => `Pista ${m.court.number} para el ${on(m)}.`,
  sin_pista: (m) => `El ${on(m)} está sin pista.`,
  hora: (m) => `El partido del ${dayShort(m.day)} pasa a las ${m.time}.`,
  condiciones: (m) => `Cambian las condiciones de tu partido del ${on(m)}. Conservas tu plaza.`,
  posiciones: (m) => `Han cambiado las posiciones de tu partido del ${on(m)}.`,
  listo: (m) => `Mañana juegas a las ${m.time} en la pista ${m.court.number}.`,
  falta_pista: (m) => `Mañana jugáis a las ${m.time} y no hay ninguna pista apuntada.`,
  falta_gente: (m) => `Para mañana a las ${m.time} aún falta gente.${m.fixture ? '' : ' Comparte el partido.'}`,
  cancelado: (m) => `Se ha cancelado el partido del ${on(m)}.`,
  apuntar: () => 'Apunta el resultado del partido.',
  confirmar: (m) => `Confirma el resultado del ${on(m)} antes del ${momentText(awaiting(m)?.until ?? 0)}.`,
  responder: (m) => `Responde al resultado del ${on(m)} antes del ${momentText(awaiting(m)?.until ?? 0)}.`,
  discutido: () => 'La otra pareja apunta otro resultado. Respóndele en Pádel Náutico.',
  turno: (m, to) => `Hay una plaza para ti el ${on(m)}. Contesta antes ${turnLimit(m.waiting.find((w) => w.memberId === to)?.until ?? 0)}.`,
  plaza_libre: (m) => `Hay una plaza libre el ${on(m)}. Entra quien llegue antes.`,
  invitacion: (m) => `Te invitan a un partido: ${on(m)}.`,
  avisame: (m) => `Sale un partido para ti: ${on(m)}. ${m.players.length === 3 ? 'Falta 1' : `Faltan ${4 - m.players.length}`}.`,
  chat: (m) => `Mensajes nuevos en tu partido del ${on(m)}.`,
  revision_admin: () => 'Hay un resultado por revisar.',
};

export function pushFor(kind: string, m: Match, to: string): PushDraft | null {
  const text = TEXTS[kind]?.(m, to);
  return text ? { text, starts: URGENT.has(kind) ? startOf(m) : null } : null;
}
