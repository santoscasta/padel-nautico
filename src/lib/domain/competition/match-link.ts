/**
 * Lo que el partido de un cruce le cuenta a su competición. Se guardan por separado, así que esto se puede repetir
 * las veces que haga falta: con la competición ya al día no cambia nada.
 */
import { REASON_NOT_PLAYED } from '../fixture-match';
import type { FixtureRef, Match, Teams } from '../match';
import { startOf } from '../time';
import { need, pairById, step } from './base';
import { cancelDate, closeFixture, matchWithoutResult, moveFixtureTime, reportResult } from './fixtures';
import { roundName } from './names';
import type { CompetitionState, Ctx, Fixture, Step } from './types';

/** El cruce que tiene ese partido como fecha viva. */
export const linkOf = (s: CompetitionState, matchId: string): Fixture | null =>
  (s.competition.status === 'en_juego'
    ? s.fixtures.find((f) => f.status === 'con_fecha' && f.matchId === matchId) ?? null
    : null);

/** Partido sin jugar cuyo cruce ya no lo espera: hay que cancelarlo. */
export const isOrphan = (s: CompetitionState | null, m: Match): boolean =>
  m.fixture !== null && ['programado', 'por_resultado'].includes(m.status) && (s === null || linkOf(s, m.id) === null);

export function followMatch(s: CompetitionState, m: Match, by: string | null, ctx: Ctx): Step {
  const f = linkOf(s, m.id);
  if (!f) return step(s);
  switch (m.status) {
    // «No se ha jugado» también cancela el partido, pero el cruce lo decide un administrador.
    case 'cancelado': return m.reason === REASON_NOT_PLAYED && ctx.now >= startOf(m)
      ? matchWithoutResult(s, m.id, ctx) : cancelDate(s, m.id, by, ctx);
    // La pareja «a» del partido es siempre «home»: `keepsPairs` no deja apuntarlo de otra forma.
    case 'cerrado': return closeFixture(s, m.id, m.final?.sets ?? [], ctx);
    case 'sin_resultado': return matchWithoutResult(s, m.id, ctx);
    case 'propuesto':
    case 'discutido':
    case 'en_revision': return f.reported ? step(s) : reportResult(s, m.id, ctx);
    case 'programado':
    case 'por_resultado': return f.matchAt === startOf(m) ? step(s) : moveFixtureTime(s, m.id, m.time, ctx);
  }
}

const teamOf = (s: CompetitionState, pairId: string | null): readonly [string, string] => {
  const [first, second] = pairById(s, pairId)?.players ?? [null, null];
  need(first !== null && second !== null, 'Este cruce no admite fecha.');
  return [first as string, second as string];
};

export function fixtureRef(s: CompetitionState, f: Fixture): FixtureRef {
  const teams: Teams = { a: teamOf(s, f.home), b: teamOf(s, f.away) };
  return {
    competitionId: s.competition.id, fixtureId: f.id, title: `${s.competition.name} · ${roundName(s, f.round)}`,
    decisive: s.competition.format === 'torneo', teams,
  };
}
