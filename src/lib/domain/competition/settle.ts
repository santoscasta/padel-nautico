/**
 * Consecuencias de cualquier cambio: retiradas, avance del cuadro y final. `at` es el momento del cambio,
 * no el de ahora, para que avanzar tarde dé el mismo resultado.
 */
import { addDays, clockOf, dayOf } from '../time';
import {
  fixtureData, isOpen, membersOf, notice, pairById, patchCompetition, patchFixture, step, chain,
} from './base';
import { roundDeadline, sundayFrom } from './draw';
import { drawSeedFor, standings } from './standings';
import type { CompetitionState, Fixture, Result, Step } from './types';

export const WALKOVER = [{ a: 6, b: 0 }, { a: 6, b: 0 }] as const;
const WALKOVER_AWAY = [{ a: 0, b: 6 }, { a: 0, b: 6 }] as const;

/** Resultado sin jugar: 6-0, 6-0 para quien gana, o nada. */
export function unplayed(f: Fixture, winner: string | null): Result {
  const sets = winner === null ? [] : winner === f.home ? WALKOVER : WALKOVER_AWAY;
  return { winner, sets, unplayed: true };
}

/** Deja el cruce resuelto sin jugarse y cancela su partido si lo tenía. */
export function resolve(s: CompetitionState, f: Fixture, winner: string | null, at: number): Step {
  const state = patchFixture(s, f.id, {
    status: 'decidido', since: at, result: unplayed(f, winner),
    matchId: null, matchAt: null, reported: false, decideBy: null,
  });
  return step(state, [], f.matchId ? [f.matchId] : []);
}

const retired = (s: CompetitionState, id: string | null): boolean => pairById(s, id)?.status === 'retirada';

/** Cruce abierto con alguna pareja retirada: pasa la otra, o nadie. */
function withdrawal(s: CompetitionState, f: Fixture, at: number): Step | null {
  if (!isOpen(f) || f.reported || f.home === null || f.away === null) return null;
  const gone = [f.home, f.away].filter((id) => retired(s, id));
  if (gone.length === 0) return null;
  const annulled = gone.some((id) => pairById(s, id)?.annulled);
  const winner = gone.length === 2 || annulled ? null : f.home === gone[0] ? f.away : f.home;
  return resolve(s, f, winner, at);
}

/** Domingo de la ronda, o el que deje al menos 7 días desde que se conocen los rivales. */
function knownDeadline(s: CompetitionState, round: number, at: number): string {
  const { startsOn, roundWeeks } = s.competition;
  const planned = roundDeadline(startsOn, round, roundWeeks);
  const week = sundayFrom(addDays(dayOf(at), clockOf(at) === '00:00' ? 6 : 7));
  return week > planned ? week : planned;
}

/** Rellena un cruce del cuadro cuando sus dos anteriores ya están resueltos. */
function advanceBracket(s: CompetitionState, f: Fixture, at: number): Step | null {
  if (f.status !== 'futuro') return null;
  const feeders = [0, 1].map((i) => s.fixtures.find((x) => x.round === f.round - 1 && x.position === f.position * 2 + i));
  if (feeders.some((x) => !x || isOpen(x))) return null;
  const [home, away] = feeders.map((x) => x?.result?.winner ?? null);
  const filled: Fixture = { ...f, home, away, since: at };
  const state = patchFixture(s, f.id, filled);
  if (home === null || away === null) {
    const alone = home ?? away;
    return resolve(state, filled, retired(s, alone) ? null : alone, at);
  }
  if (retired(s, home) || retired(s, away)) return withdrawal(state, filled, at) ?? step(state);
  const next: Fixture = { ...filled, status: 'sin_fecha', deadline: knownDeadline(s, f.round, at) };
  const ready = patchFixture(s, f.id, next);
  return step(ready, [home, away].flatMap((pairId) =>
    notice(ready, 'rival_nuevo', membersOf(ready, [pairId]), { ...fixtureData(next), pairId })));
}

/** Winners y semillas de sorteo cuando ya no queda ningún cruce abierto. */
function finish(s: CompetitionState): Step {
  const { format } = s.competition;
  const drawSeeds = format === 'liga'
    ? s.competition.drawSeeds.map((seed, group) =>
      seed ?? (s.fixtures.some((f) => f.group === group && isOpen(f)) ? null : drawSeedFor(s, group)))
    : [];
  const seeded = drawSeeds.some((seed, i) => seed !== s.competition.drawSeeds[i])
    ? patchCompetition(s, { drawSeeds }) : s;
  // Quien gana su grupo lo gana al cerrarse: retirarse después, con otros grupos en juego, no se lo quita.
  const groupWinners = drawSeeds.map((seed, g) => {
    if (seed === null) return null;
    if (s.competition.drawSeeds[g] !== null) return s.competition.winners[g] ?? null;
    return standings(seeded, g).find((r) => !r.retired)?.pairId ?? null;
  });
  const drawn = seeded === s ? s : patchCompetition(seeded, { winners: groupWinners });
  if (drawn.fixtures.some(isOpen)) return step(drawn);
  const last = Math.max(...drawn.fixtures.map((f) => f.round));
  const winners = format === 'liga'
    ? groupWinners
    : drawn.fixtures.filter((f) => f.round === last).map((f) => f.result?.winner ?? null);
  const state = patchCompetition(drawn, { status: 'terminada', winners });
  const enrolled = state.pairs.filter((p) => p.status === 'inscrita').map((p) => p.id);
  return step(state, notice(state, 'competicion_terminada', membersOf(state, enrolled), { winners }));
}

export function settle(s: CompetitionState, at: number): Step {
  if (s.competition.status !== 'en_juego') return step(s);
  for (const f of s.fixtures) {
    const out = withdrawal(s, f, at) ?? advanceBracket(s, f, at);
    if (out && out.state !== s) return chain(out, (next) => settle(next, at));
  }
  return finish(s);
}
