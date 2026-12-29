/** El partido de un cruce: solo lo juegan sus cuatro, cada uno en su pareja. Sin uno de ellos, no hay fecha. */
import { closeSeats, holderReminder, notify, playerIds, when, type Ctx } from './advance';
import { freeSeats, inTeam, type Match, type Outcome, type Seat, type Teams } from './match';

export const TEXT_FIXTURE = 'En el partido de un cruce no se puede.';
export const REASON_DROPPED = 'Hay que buscar otra fecha.';
export const REASON_NOT_PLAYED = 'No se ha jugado.';

export const fixtureIds = (m: Match): ReadonlyArray<string> =>
  (m.fixture ? [...m.fixture.teams.a, ...m.fixture.teams.b] : []);
export const isInFixture = (m: Match, id: string): boolean => fixtureIds(m).includes(id);

const seatsOf = (teams: Teams, id: string): ReadonlyArray<Seat> =>
  (inTeam(teams.a, id) ? [1, 2] : inTeam(teams.b, id) ? [3, 4] : []);
/** «home» en las plazas 1 y 2; «away», en la 3 y la 4. */
export const seatInFixture = (teams: Teams, id: string): Seat =>
  ([...teams.a, ...teams.b].indexOf(id) + 1) as Seat;

export const isOwnSeat = (m: Match, id: string, seat: Seat): boolean =>
  m.fixture === null || seatsOf(m.fixture.teams, id).includes(seat);
/** La plaza en la que entra al aceptar la fecha. */
export function seatToTake(m: Match, id: string): Seat | null {
  if (!m.fixture) return null;
  const free = seatsOf(m.fixture.teams, id).filter((s) => freeSeats(m).includes(s));
  const own = seatInFixture(m.fixture.teams, id);
  return free.includes(own) ? own : free[0] ?? null;
}

const samePair = (x: readonly [string, string], y: readonly [string, string]): boolean => x.every((id) => y.includes(id));
export const keepsPairs = (m: Match, teams: Teams): boolean =>
  m.fixture === null || (samePair(m.fixture.teams.a, teams.a) && samePair(m.fixture.teams.b, teams.b));

/** Se descarta la fecha. El aviso lo da la competición, a los cuatro. */
export const dateDropped = (m: Match, reason: string | null = null): Match =>
  ({ ...closeSeats(m), status: 'cancelado', reason: reason ?? REASON_DROPPED });

/** La competición ya no necesita este partido. Lo que tenga un resultado apuntado sigue su curso. */
export function endFixtureMatch(m: Match, reason: string, actor: string | null, ctx: Ctx): Outcome {
  if (m.status !== 'programado' && m.status !== 'por_resultado') return { match: m, notices: [], levels: [] };
  const match: Match = { ...closeSeats(m), status: 'cancelado', reason };
  const to = playerIds(m).filter((id) => id !== actor);
  const notices = reason === REASON_NOT_PLAYED
    ? notify(match, to, 'no_jugado', `El partido del ${when(m)} consta como no jugado. Decidirá un administrador.`, false)
    : notify(match, to, 'cancelado', `Se ha cancelado el partido del ${when(m)}.${holderReminder(m, ctx)} Motivo: ${reason}`, true);
  return { match, notices, levels: [] };
}
