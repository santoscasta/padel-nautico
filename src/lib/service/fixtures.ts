/** Poner fecha a un cruce, contestarla y decir que no se jugó. El partido es uno normal de Pádel Náutico. */
import { fixtureById } from '@/lib/domain/competition/base';
import { dateError, notPlayed, scheduleFixture } from '@/lib/domain/competition/fixtures';
import { fixtureRef, linkOf } from '@/lib/domain/competition/match-link';
import * as cmd from '@/lib/domain/commands';
import { endFixtureMatch, isInFixture, REASON_NOT_PLAYED, seatToTake } from '@/lib/domain/fixture-match';
import type { Match } from '@/lib/domain/match';
import type { Clock, Day } from '@/lib/domain/time';
import { catchUp, contextOf, update } from './competitions';
import { NotFoundError, TEXT_NO_MATCH, type Deps } from './deps';
import { command, createMatch, joinMatch } from './matches';

const { RuleError } = cmd;

/** Nace un partido privado del cruce. Si no se puede apuntar en la competición, se deshace. */
export async function proposeDate(
  deps: Deps, actor: string, competitionId: string, fixtureId: string, { day, time }: Readonly<{ day: Day; time: Clock }>,
): Promise<Match> {
  const state = await catchUp(deps, competitionId);
  const error = dateError(state, fixtureId, actor, day);
  if (error) throw new RuleError(error);
  const match = await createMatch(deps, actor, {
    day, time, visibility: 'privado', range: 'cualquiera', kind: 'todos', court: null,
  }, fixtureRef(state, fixtureById(state, fixtureId)));
  try {
    await update(deps, competitionId, (s, ctx) => scheduleFixture(s, fixtureId, { matchId: match.id, day, time }, actor, ctx));
  } catch (e: unknown) {
    await command(deps, match.id, actor, (m, ctx) => endFixtureMatch(m, 'No se llegó a proponer.', actor, ctx));
    throw e;
  }
  return match;
}

async function fixtureMatch(deps: Deps, actor: string, matchId: string): Promise<Match> {
  const m = await deps.store.getMatch(matchId);
  if (!m || !isInFixture(m, actor)) throw new NotFoundError(TEXT_NO_MATCH);
  return m;
}

/** «Me viene bien»: entra en la plaza que tiene al lado de su pareja. */
export async function acceptDate(deps: Deps, actor: string, matchId: string): Promise<Match> {
  const seat = seatToTake(await fixtureMatch(deps, actor, matchId), actor);
  if (!seat) throw new RuleError('Tu plaza ya está ocupada.');
  return joinMatch(deps, actor, matchId, seat, null);
}

/** «No puedo»: se cancela esa fecha para los cuatro. */
export async function refuseDate(deps: Deps, actor: string, matchId: string): Promise<Match> {
  await fixtureMatch(deps, actor, matchId);
  return command(deps, matchId, actor, (m, ctx) => cmd.leave(m, actor, ctx));
}

/** «No se ha jugado»: pasa a decidirlo un administrador. */
export async function reportNotPlayed(deps: Deps, actor: string, matchId: string): Promise<void> {
  const { fixture } = await fixtureMatch(deps, actor, matchId);
  if (!fixture) return;
  const state = await catchUp(deps, fixture.competitionId);
  // Si el cruce ya tiene otra fecha, este botón era de la anterior.
  if (!linkOf(state, matchId)) throw new RuleError('Este partido ya no cuenta para el cruce.');
  notPlayed(state, fixture.fixtureId, actor, await contextOf(deps));
  // Primero el partido: si a la vez alguien apunta el resultado, solo vale una de las dos cosas. El cruce lo sigue.
  await command(deps, matchId, actor, (m, ctx) => {
    const out = endFixtureMatch(m, REASON_NOT_PLAYED, actor, ctx);
    if (out.match === m) throw new RuleError('Ya hay un resultado apuntado.');
    return out;
  });
}
