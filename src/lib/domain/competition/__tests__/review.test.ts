import { describe, expect, it } from 'vitest';
import { advanceCompetition } from '../advance';
import { DECIDE_MS, decideFixture, toDecision } from '../fixtures';
import { standings } from '../standings';
import type { CompetitionState } from '../types';
import { withdrawPair } from '../withdraw';
import { ADMIN, at, ctx, enrolled, elosFor, fixture, kinds, open, playerOf, PUBLISH, published } from './helpers';
import { publishDraw } from '../publish';

const NOW = ctx(at('2027-01-11'));
const toDecide = (s: CompetitionState, id: string): CompetitionState => toDecision(s, fixture(s, id), NOW.now, [ADMIN]).state;

describe('la tabla no enseña el orden por nivel', () => {
  it('hasta el sorteo las empatadas comparten puesto y van por inscripción', () => {
    const levels = Object.fromEntries(Object.entries(elosFor(4)).map(([id, elo]) => [id, 5000 - elo]));
    const s = publishDraw(enrolled('liga', 4), levels, ADMIN, PUBLISH).state;
    expect(s.pairs.find((p) => p.id === 'p4')?.seed).toBe(1);
    expect(standings(s, 0).map((r) => [r.pairId, r.position])).toEqual([['p1', 1], ['p2', 1], ['p3', 1], ['p4', 1]]);
    const { id, home, away } = s.fixtures[0];
    const after = decideFixture(toDecide(s, id), id, { type: 'gana', pairId: home ?? '' }, ADMIN, NOW).state;
    const rows = standings(after, 0);
    expect(rows[0]).toMatchObject({ pairId: home, position: 1 });
    expect(rows.slice(1).map((r) => r.position)).toEqual([2, 2, 4]);
    expect(rows[3].pairId).toBe(away);
  });
});

describe('quien juega el cruce se entera de lo que se decide', () => {
  const s = published('liga', 4);
  const { id, home, away } = s.fixtures[0];
  const four = [home, away].flatMap((p) => s.pairs.find((x) => x.id === p)?.players ?? []).toSorted();

  it.each([
    [{ type: 'mas_dias' } as const, null],
    [{ type: 'sin_jugar' } as const, null],
    [{ type: 'gana', pairId: home ?? '' } as const, home],
  ])('%o', (decision, winner) => {
    const [n] = decideFixture(toDecide(s, id), id, decision, ADMIN, NOW).notices;
    expect(n).toMatchObject({ kind: 'cruce_decidido', data: { outcome: decision.type, winner } });
    expect([...n.to].toSorted()).toEqual(four);
  });

  it('también si se cierra solo a los 7 días', () => {
    const out = advanceCompetition(toDecide(s, id), ctx(NOW.now + DECIDE_MS));
    expect(out?.notices.find((n) => n.kind === 'cruce_decidido')).toMatchObject({ data: { outcome: 'plazo' } });
  });

  it('un solo aviso si a la vez tienen rival nuevo o acaba el torneo', () => {
    let cup = published('torneo', 4);
    const [semi, other] = open(cup);
    const win = (state: CompetitionState, fid: string) =>
      decideFixture(toDecide(state, fid), fid, { type: 'gana', pairId: fixture(state, fid).home ?? '' }, ADMIN, NOW);
    cup = win(cup, semi.id).state;
    const second = win(cup, other.id);
    expect(kinds(second)).toEqual(['cruce_decidido', 'rival_nuevo', 'rival_nuevo']);
    const [decided, ...rivals] = second.notices;
    expect(decided.to).toContain(playerOf(cup, other.away));
    expect(decided.to.some((p) => rivals.some((r) => r.to.includes(p)))).toBe(false);
    const [final] = open(second.state);
    expect(kinds(win(second.state, final.id))).toEqual(['competicion_terminada']);
  });
});

it('quien gana su grupo lo conserva aunque se retire con otro grupo en juego', () => {
  let s = published('liga', 12);
  for (const f of s.fixtures.filter((x) => x.group === 0)) {
    const best = [f.home, f.away].includes('p1') ? 'p1' : f.home ?? '';
    s = decideFixture(toDecide(s, f.id), f.id, { type: 'gana', pairId: best }, ADMIN, NOW).state;
  }
  expect(s.competition).toMatchObject({ status: 'en_juego', winners: ['p1', null] });
  s = { ...s, fixtures: s.fixtures.map((f) => (f.group === 0 ? { ...f, status: 'jugado' } : f)) };
  s = withdrawPair(s, 'p1', 'a1', NOW).state;
  for (const f of open(s)) s = decideFixture(toDecide(s, f.id), f.id, { type: 'gana', pairId: f.home ?? '' }, ADMIN, NOW).state;
  expect(s.competition.status).toBe('terminada');
  expect(s.competition.winners[0]).toBe('p1');
  expect(s.competition.winners[1]).not.toBeNull();
});
