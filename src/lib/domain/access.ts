/** Quién puede entrar en un partido, esperar plaza o ser invitado. */
import { isInFixture } from './fixture-match';
import { formatTenths, inRange } from './level';
import {
  isFull, isPlayer, kindFits, TEXT_DAY_TAKEN, TEXT_FULL, TEXT_NO_LEVEL,
  type Invite, type Joiner, type Match,
} from './match';
import { clockOf, startOf } from './time';
import { heldText, MAX_WAITING, seatsFor, waiterOf } from './waitlist';

/** `hasLink`: trae el enlace que da quien juega. Abre los privados y, en los abiertos, salta el nivel y el tipo. */
export type AccessOpts = Readonly<{ now: number; busyThatDay: boolean; hasLink: boolean }>;
export const TEXT_CLOSED = 'Este partido ya no admite jugadores.';
export const TEXT_ALL_FULL = 'El partido y la lista de espera están completos.';

/** La invitación que esa persona puede ver. Las silenciadas no existen para ella. */
export const inviteFor = (m: Match, id: string): Invite | null =>
  m.invites.find((i) => i.memberId === id && !i.muted) ?? null;
/** Puede ver un partido privado sin su enlace. Quien perdió el turno sigue viéndolo, para poder volver a apuntarse. */
export const isLinked = (m: Match, id: string): boolean =>
  isPlayer(m, id) || waiterOf(m, id) !== null || inviteFor(m, id) !== null || isInFixture(m, id)
  || m.missed.some((w) => w.memberId === id);

/** Lo que tiene que cumplir la persona, sin mirar si hay plaza. */
function personBlock(m: Match, who: Joiner, opts: AccessOpts): string | null {
  if (opts.busyThatDay) return TEXT_DAY_TAKEN;
  if (m.fixture) return isInFixture(m, who.id) ? null : 'En este partido solo juegan las dos parejas del cruce.';
  if (m.visibility === 'privado') {
    return opts.hasLink || isLinked(m, who.id) ? null : 'A un partido privado se entra solo con su enlace.';
  }
  if (m.kind === 'mixto' && who.gender === 'nd') return 'Es un partido mixto. Para unirte, elige mujer u hombre en Editar perfil.';
  // Quien espera ya se comprobó al apuntarse: si su nivel se mueve, o entró con el enlace, se respeta el sitio.
  return opts.hasLink || waiterOf(m, who.id) ? null : limitText(m, who);
}

/** Qué condición del partido no cumple. */
function limitText(m: Match, who: Joiner): string | null {
  if (!kindFits(m.kind, who.gender)) return `Es un partido ${m.kind}.`;
  if (who.elo !== null && !inRange(who.elo, m.range)) {
    return `Es para niveles de ${formatTenths(m.range.min)} a ${formatTenths(m.range.max)} y el tuyo es ${formatTenths(who.level ?? 10)}.`;
  }
  return null;
}

/** La condición que se salta gracias al enlace, para decírselo antes de que entre. */
export const passText = (m: Match, who: Joiner, opts: AccessOpts): string | null =>
  (opts.hasLink && m.visibility === 'abierto' && !m.fixture ? limitText(m, who) : null);

function noSeatText(m: Match, who: Joiner): string {
  const late = m.missed.findLast((x) => x.memberId === who.id);
  return late ? `Tu turno terminó a las ${clockOf(late.until)}.` : heldText(m, who.gender);
}

/** Primera razón por la que no puede unirse, en el orden del diseño. */
export function joinBlock(m: Match, who: Joiner, opts: AccessOpts): string | null {
  if (who.elo === null) return TEXT_NO_LEVEL;
  if (m.status !== 'programado' || opts.now >= startOf(m)) return TEXT_CLOSED;
  if (isFull(m)) return TEXT_FULL;
  return personBlock(m, who, opts) ?? (seatsFor(m, who.id, who.gender) <= 0 ? noSeatText(m, who) : null);
}

/** Por qué no puede apuntarse a la lista de espera. */
export function waitBlock(m: Match, who: Joiner, opts: AccessOpts): string | null {
  if (who.elo === null) return TEXT_NO_LEVEL;
  if (m.status !== 'programado' || opts.now >= startOf(m) || m.fixture) return TEXT_CLOSED;
  if (isPlayer(m, who.id) || waiterOf(m, who.id)) return 'Ya estás apuntado.';
  if (m.barred.includes(who.id)) return TEXT_CLOSED;
  if (seatsFor(m, who.id, who.gender) > 0) return 'Hay una plaza libre. Puedes unirte ya.';
  return personBlock(m, who, opts)
    ?? (m.waiting.length >= MAX_WAITING ? TEXT_ALL_FULL : null);
}
