import { describe, expect, it } from 'vitest';
import { RuleError } from '../../commands';
import { addDays, dayOf, HOUR } from '../../time';
import { advanceCompetition, nextCompetitionAt } from '../advance';
import {
  cancelDate, closeFixture, decideFixture, matchWithoutResult, notPlayed, reportResult, scheduleFixture,
} from '../fixtures';
import { standings } from '../standings';
import type { CompetitionState, Ctx, Format, Step } from '../types';
import { cancelCompetition, removeMember, withdrawPair } from '../withdraw';
import { ADMIN, at, ctx, playerOf, PUBLISH, published } from './helpers';

/** Azar sembrado (mulberry32). */
function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SCORES = [
  [{ a: 6, b: 4 }, { a: 6, b: 3 }], [{ a: 4, b: 6 }, { a: 5, b: 7 }],
  [{ a: 6, b: 4 }, { a: 4, b: 6 }, { a: 3, b: 3 }], [{ a: 6, b: 1 }, { a: 2, b: 1 }],
];

function act(s: CompetitionState, c: Ctx, rnd: () => number, n: number): Step | null {
  const pick = <T,>(list: ReadonlyArray<T>): T => list[Math.floor(rnd() * list.length)];
  const live = s.fixtures.filter((f) => ['sin_fecha', 'con_fecha', 'por_decidir', 'futuro'].includes(f.status));
  if (!live.length) return null;
  const f = pick(live);
  const actor = playerOf(s, rnd() < 0.5 ? f.home : f.away);
  const roll = rnd();
  if (roll < 0.004) return cancelCompetition(s, 'motivo', ADMIN, c);
  if (roll < 0.03) return withdrawPair(s, pick(s.pairs).id, ADMIN, c);
  if (roll < 0.04) return removeMember(s, pick(s.pairs).players[0], rnd() < 0.5 ? 'borrado' : 'suspendido', c);
  if (f.status === 'sin_fecha') {
    const day = addDays(dayOf(c.now), 1);
    return scheduleFixture(s, f.id, { matchId: `m${n}`, day, time: '19:30' }, actor, c);
  }
  if (f.status === 'con_fecha' && f.matchId) {
    if (roll < 0.5) return closeFixture(s, f.matchId, pick(SCORES), c);
    if (roll < 0.6) return cancelDate(s, f.matchId, actor, c);
    if (roll < 0.7) return matchWithoutResult(s, f.matchId, c);
    if (roll < 0.8) return reportResult(s, f.matchId, c);
    return notPlayed(s, f.id, actor, c);
  }
  const decision = pick([
    { type: 'gana' as const, pairId: (rnd() < 0.5 ? f.home : f.away) ?? '' },
    { type: 'mas_dias' as const }, { type: 'sin_jugar' as const },
  ]);
  return decideFixture(s, f.id, decision, ADMIN, c);
}

function check(s: CompetitionState): void {
  expect(new Set(s.fixtures.map((f) => f.id)).size).toBe(s.fixtures.length);
  const meetings = s.fixtures.filter((f) => f.home && f.away).map((f) => [f.home, f.away].sort().join());
  expect(new Set(meetings).size).toBe(meetings.length);
  expect(s.fixtures.every((f) => !f.home || f.home !== f.away)).toBe(true);
  const matches = s.fixtures.flatMap((f) => (f.matchId ? [f.matchId] : []));
  expect(new Set(matches).size).toBe(matches.length);
}

function simulate(format: Format, pairs: number, seed: number, activity: number): CompetitionState {
  const rnd = random(seed);
  let s = published(format, pairs);
  let now = PUBLISH.now;
  for (let n = 0; n < 250 && s.competition.status === 'en_juego'; n += 1) {
    now += Math.ceil(rnd() * 20) * HOUR;
    s = advanceCompetition(s, ctx(now))?.state ?? s;
    if (s.competition.status !== 'en_juego' || rnd() > activity) continue;
    try {
      s = act(s, ctx(now), rnd, n)?.state ?? s;
    } catch (error) {
      if (!(error instanceof RuleError)) throw error;
    }
  }
  for (let i = 0; i < 500; i += 1) {
    const next = nextCompetitionAt(s);
    if (next === null) break;
    s = advanceCompetition(s, ctx(Math.max(now, next)))?.state ?? s;
    now = Math.max(now, next);
  }
  return s;
}

function verify(format: Format, count: number, seed: number, activity: number): void {
  const s = simulate(format, count, seed, activity);
  expect(['terminada', 'cancelada'], `${format} ${count} semilla ${seed}`).toContain(s.competition.status);
  expect(nextCompetitionAt(s)).toBeNull();
  expect(advanceCompetition(s, ctx(at('2030-01-01')))).toBeNull();
  expect(JSON.parse(JSON.stringify(s))).toStrictEqual(s);
  check(s);
  if (format !== 'liga') return;
  const sizes = s.competition.drawSeeds.map((_, g) => s.pairs.filter((p) => p.group === g).length);
  expect(s.fixtures).toHaveLength(sizes.reduce((sum, n) => sum + (n * (n - 1)) / 2, 0));
  sizes.forEach((_, g) => expect(standings(s, g).every((r) => r.points >= 0 && r.won + r.drawn + r.lost === r.played)).toBe(true));
}

describe('propiedades: toda competición termina', () => {
  it.each(Array.from({ length: 21 }, (_, i) => i + 4))('liga de %i parejas', (count) => {
    [0, 0.3, 1].forEach((activity, i) => verify('liga', count, count * 10 + i, activity));
  });

  it.each(Array.from({ length: 13 }, (_, i) => i + 4))('torneo de %i parejas', (count) => {
    [0, 0.4, 0.8, 1].forEach((activity, i) => verify('torneo', count, count * 100 + i, activity));
  });
});
