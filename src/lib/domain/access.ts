/** Quién puede entrar en un partido, esperar plaza o ser invitado. */
import { formatTenths, inRange } from './level';
import {
  isFull, isPlayer, kindFits, TEXT_DAY_TAKEN, TEXT_FULL, TEXT_NO_LEVEL,
  type Invite, type Joiner, type Match,
} from './match';
import { clockOf, startOf } from './time';
import { heldUntil, MAX_WAITING, seatsFor, waiterOf } from './waitlist';

export type AccessOpts = Readonly<{ now: number; busyThatDay: boolean; hasLink: boolean }>;
const TEXT_CLOSED = 'Este partido ya no admite jugadores.';

/** La invitación que esa persona puede ver. Las silenciadas no existen para ella. */
export const inviteFor = (m: Match, id: string): Invite | null =>
  m.invites.find((i) => i.memberId === id && !i.muted) ?? null;
const isInFixture = (m: Match, id: string): boolean =>
  m.fixture !== null && [...m.fixture.teams.a, ...m.fixture.teams.b].includes(id);
/** Puede ver un partido privado sin su enlace. */
export const isLinked = (m: Match, id: string): boolean =>
  isPlayer(m, id) || waiterOf(m, id) !== null || inviteFor(m, id) !== null || isInFixture(m, id);

/** Lo que tiene que cumplir la persona, sin mirar si hay plaza. */
function personBlock(m: Match, who: Joiner, opts: AccessOpts): string | null {
  if (opts.busyThatDay) return TEXT_DAY_TAKEN;
  if (m.fixture) return isInFixture(m, who.id) ? null : 'En este partido solo juegan las dos parejas del cruce.';
  if (m.visibility === 'privado') {
    return opts.hasLink || isLinked(m, who.id) ? null : 'A un partido privado se entra solo con su enlace.';
  }
  if (!kindFits(m.kind, who.gender)) return `Es un partido ${m.kind}.`;
  // El nivel se comprobó al apuntarse a la espera: si se mueve unas décimas, se respeta el sitio.
  if (who.elo !== null && !waiterOf(m, who.id) && !inRange(who.elo, m.range)) {
    return `Es para niveles de ${formatTenths(m.range.min)} a ${formatTenths(m.range.max)} y el tuyo es ${formatTenths(who.level ?? 10)}.`;
  }
  return null;
}

function heldText(m: Match, id: string): string {
  const late = m.missed.findLast((x) => x.memberId === id);
  if (late) return `Tu turno terminó a las ${clockOf(late.until)}.`;
  return `La plaza está guardada para la lista de espera hasta las ${clockOf(heldUntil(m) ?? 0)}.`;
}

/** Primera razón por la que no puede unirse, en el orden del diseño. */
export function joinBlock(m: Match, who: Joiner, opts: AccessOpts): string | null {
  if (who.elo === null) return TEXT_NO_LEVEL;
  if (m.status !== 'programado' || opts.now >= startOf(m)) return TEXT_CLOSED;
  if (isFull(m)) return TEXT_FULL;
  return personBlock(m, who, opts) ?? (seatsFor(m, who.id) <= 0 ? heldText(m, who.id) : null);
}

/** Por qué no puede apuntarse a la lista de espera. */
export function waitBlock(m: Match, who: Joiner, opts: AccessOpts): string | null {
  if (who.elo === null) return TEXT_NO_LEVEL;
  if (m.status !== 'programado' || opts.now >= startOf(m) || m.fixture) return TEXT_CLOSED;
  if (isPlayer(m, who.id) || waiterOf(m, who.id)) return 'Ya estás apuntado.';
  if (m.barred.includes(who.id)) return TEXT_CLOSED;
  if (seatsFor(m, who.id) > 0) return 'Hay una plaza libre. Puedes unirte ya.';
  return personBlock(m, who, opts)
    ?? (m.waiting.length >= MAX_WAITING ? 'El partido y la lista de espera están completos.' : null);
}
