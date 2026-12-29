import { describe, expect, it } from 'vitest';
import { competitionScoreError, standings } from '../standings';
import {
  cancelDate, closeFixture, dateError, decideFixture, matchWithoutResult, moveFixtureTime, notPlayed,
  reportResult, scheduleFixture,
} from '../fixtures';
import { removeMember, withdrawPair } from '../withdraw';
import type { CompetitionState } from '../types';
import { ADMIN, at, ctx, fixture, open, playerOf, published } from './helpers';

const WIN = [{ a: 6, b: 4 }, { a: 6, b: 3 }];
const DRAW = [{ a: 6, b: 4 }, { a: 4, b: 6 }, { a: 3, b: 3 }];
const NOW = ctx(at('2027-01-11'));

/** Pone fecha y cierra el cruce con el tanteo visto por home. */
function play(s: CompetitionState, id: string, sets = WIN): CompetitionState {
  const actor = playerOf(s, fixture(s, id).home);
  const dated = scheduleFixture(s, id, { matchId: `m-${id}`, day: '2027-01-12', time: '19:30' }, actor, NOW).state;
  return closeFixture(dated, `m-${id}`, sets, ctx(at('2027-01-13'))).state;
}
const between = (s: CompetitionState, a: string, b: string): string =>
  s.fixtures.find((f) => [f.home, f.away].includes(a) && [f.home, f.away].includes(b))?.id ?? '';
/** El primero gana al segundo. */
const beat = (s: CompetitionState, a: string, b: string, sets = WIN): CompetitionState => {
  const id = between(s, a, b);
  return play(s, id, fixture(s, id).home === a ? sets : sets.map((x) => ({ a: x.b, b: x.a })));
};
const points = (s: CompetitionState) => Object.fromEntries(standings(s, 0).map((r) => [r.pairId, r.points]));

describe('empate (criterio 29)', () => {
  it('se rechaza en torneo y vale en liga', () => {
    expect(competitionScoreError('torneo', DRAW))
      .toBe('En el torneo tiene que haber ganador. Si acabáis igualados, un último juego lo decide.');
    expect(competitionScoreError('liga', DRAW)).toBeNull();
    expect(competitionScoreError('torneo', WIN)).toBeNull();
    expect(competitionScoreError('liga', [])).toBe('Apunta entre uno y tres sets.');
  });

  it('da 1 punto a cada pareja en liga', () => {
    const s = published('liga', 4);
    const after = play(s, s.fixtures[0].id, DRAW);
    const { home, away } = s.fixtures[0];
    expect([points(after)[home!], points(after)[away!]]).toEqual([1, 1]);
  });
});

describe('fechas', () => {
  const s = published('liga', 4);
  const id = s.fixtures[0].id;
  const actor = playerOf(s, s.fixtures[0].home);
  const date = { matchId: 'm1', day: '2027-01-12', time: '19:30' };
  const dated = scheduleFixture(s, id, date, actor, NOW);

  it('avisa a los otros tres y recuerda quién propuso primero', () => {
    expect(fixture(dated.state, id)).toMatchObject({ status: 'con_fecha', matchId: 'm1', firstProposer: s.fixtures[0].home });
    expect(dated.notices[0]).toMatchObject({ kind: 'fecha_propuesta' });
    expect(dated.notices[0].to).toHaveLength(3);
    expect(dated.notices[0].to).not.toContain(actor);
  });

  it('valida con los textos del diseño', () => {
    expect(dateError(dated.state, id, actor, '2027-01-12')).toBe('Este cruce ya tiene una fecha propuesta.');
    expect(dateError(s, id, actor, '2027-01-18')).toBe('Elige un día hasta el domingo 17 de enero.');
    expect(dateError(s, id, 'nadie', '2027-01-12')).not.toBeNull();
    expect(dateError(s, id, actor, '2027-01-17')).toBeNull();
    expect(() => scheduleFixture(dated.state, id, date, actor, NOW)).toThrow('Este cruce ya tiene una fecha propuesta.');
  });

  it('cambia la hora y descarta la fecha', () => {
    const moved = moveFixtureTime(dated.state, 'm1', '21:00', NOW).state;
    expect(fixture(moved, id).matchAt).toBe(at('2027-01-12', '21:00'));
    const out = cancelDate(moved, 'm1', actor, NOW);
    expect(fixture(out.state, id)).toMatchObject({ status: 'sin_fecha', matchId: null, matchAt: null });
    expect(out.notices[0]).toMatchObject({ kind: 'fecha_descartada' });
    expect(out.cancelMatches).toEqual(['m1']);
    expect(cancelDate(out.state, 'm1', actor, NOW).state).toBe(out.state);
  });

  it('«no se ha jugado» desde 15 minutos después y sin resultado apuntado', () => {
    const soon = ctx(at('2027-01-12', '19:40'));
    const later = ctx(at('2027-01-12', '19:45'));
    expect(() => notPlayed(dated.state, id, actor, soon)).toThrow();
    const reported = reportResult(dated.state, 'm1', later).state;
    expect(() => notPlayed(reported, id, actor, later)).toThrow();
    const out = notPlayed(dated.state, id, actor, later);
    expect(fixture(out.state, id)).toMatchObject({ status: 'por_decidir', matchId: null });
    expect(out.cancelMatches).toEqual(['m1']);
    expect(out.notices).toMatchObject([{ kind: 'por_decidir', to: [ADMIN] }]);
  });
});

describe('resultado (criterio 30)', () => {
  it('mueve la tabla una sola vez', () => {
    const s = published('liga', 4);
    const id = s.fixtures[0].id;
    const once = play(s, id);
    expect(closeFixture(once, `m-${id}`, WIN, NOW).state).toBe(once);
    expect(matchWithoutResult(once, `m-${id}`, NOW).state).toBe(once);
    expect(points(once)[s.fixtures[0].home!]).toBe(3);
  });

  it('ganar sin jugar mueve la tabla como 6-0, 6-0', () => {
    const s = published('liga', 4);
    const { id, home } = s.fixtures[0];
    const dated = scheduleFixture(s, id, { matchId: 'm1', day: '2027-01-12', time: '19:30' }, playerOf(s, home), NOW).state;
    const pending = matchWithoutResult(dated, 'm1', NOW).state;
    const out = decideFixture(pending, id, { type: 'gana', pairId: home! }, ADMIN, NOW).state;
    expect(fixture(out, id).result).toMatchObject({ winner: home, unplayed: true });
    expect(standings(out, 0)[0]).toMatchObject({ pairId: home, points: 3, setsFor: 2, gamesFor: 12, gamesAgainst: 0 });
  });
});

describe('decidir', () => {
  const s = published('liga', 4);
  const { id, home, away } = s.fixtures[0];
  const dated = scheduleFixture(s, id, { matchId: 'm1', day: '2027-01-12', time: '19:30' }, playerOf(s, home), NOW).state;
  const pending = matchWithoutResult(dated, 'm1', NOW).state;

  it('no decide quien juega el cruce', () => {
    expect(() => decideFixture(pending, id, { type: 'sin_jugar' }, playerOf(s, away), NOW))
      .toThrow('Juegas este cruce. Tiene que decidir otro administrador.');
  });

  it('da 7 días más o lo deja sin jugar', () => {
    const more = decideFixture(pending, id, { type: 'mas_dias' }, ADMIN, NOW).state;
    expect(fixture(more, id)).toMatchObject({ status: 'sin_fecha', deadline: '2027-01-24', extensions: 1, decideBy: null });
    const none = decideFixture(pending, id, { type: 'sin_jugar' }, ADMIN, NOW).state;
    expect(fixture(none, id)).toMatchObject({ status: 'decidido', result: { winner: null, unplayed: true } });
    expect(() => decideFixture(none, id, { type: 'mas_dias' }, ADMIN, NOW)).toThrow();
    expect(() => decideFixture(s, id, { type: 'sin_jugar' }, ADMIN, NOW)).toThrow();
    expect(() => decideFixture(pending, id, { type: 'gana', pairId: 'otra' }, ADMIN, NOW)).toThrow();
  });

  it('en torneo no se puede dejar sin jugar', () => {
    const t = published('torneo', 4);
    const first = open(t)[0];
    expect(() => decideFixture(
      { ...t, fixtures: t.fixtures.map((f) => (f.id === first.id ? { ...f, status: 'por_decidir' as const } : f)) },
      first.id, { type: 'sin_jugar' }, ADMIN, NOW,
    )).toThrow();
  });
});

describe('clasificación', () => {
  it('desempata primero por los partidos entre las empatadas', () => {
    let s = published('liga', 4);
    s = beat(s, 'p2', 'p1');
    s = beat(s, 'p1', 'p3', [{ a: 6, b: 0 }, { a: 6, b: 0 }]);
    s = beat(s, 'p3', 'p2');
    s = beat(s, 'p1', 'p4', [{ a: 6, b: 0 }, { a: 6, b: 0 }]);
    s = beat(s, 'p2', 'p4');
    s = beat(s, 'p3', 'p4');
    expect(standings(s, 0).map((r) => r.pairId)).toEqual(['p1', 'p2', 'p3', 'p4']);
  });

  it('con dos empatadas manda su partido aunque la otra tenga mejores sets', () => {
    let s = published('liga', 4);
    s = beat(s, 'p2', 'p1');
    s = beat(s, 'p1', 'p3', [{ a: 6, b: 0 }, { a: 6, b: 0 }]);
    s = beat(s, 'p1', 'p4', [{ a: 6, b: 0 }, { a: 6, b: 0 }]);
    s = beat(s, 'p2', 'p3');
    s = beat(s, 'p4', 'p2');
    s = beat(s, 'p3', 'p4');
    expect(standings(s, 0).map((r) => r.pairId).slice(0, 2)).toEqual(['p2', 'p1']);
  });

  it('si todo empata, sortea una sola vez al acabar y lo dice', () => {
    let s = published('liga', 4);
    for (const f of s.fixtures) s = play(s, f.id, DRAW.map((x) => ({ a: x.a, b: x.b })));
    const home = standings(s, 0);
    expect(s.competition.status).toBe('terminada');
    expect(s.competition.drawSeeds[0]).not.toBeNull();
    expect(standings(s, 0)).toEqual(home);
    expect(s.competition.winners).toEqual([home[0].pairId]);
  });
});

describe('retiradas en liga (criterio 32)', () => {
  const rivals = ['p2', 'p3', 'p4', 'p5', 'p6'];
  const withPlayed = (n: number) => rivals.slice(0, n).reduce((s, r) => beat(s, 'p1', r), published('liga', 6));

  it('con 1 de 5 jugados desaparece del cálculo', () => {
    const s = withdrawPair(withPlayed(1), 'p1', 'a1', NOW).state;
    expect(standings(s, 0).map((r) => r.pairId)).not.toContain('p1');
    expect(standings(s, 0).every((r) => r.points === 0 && r.played === 0)).toBe(true);
    expect(s.fixtures.filter((f) => [f.home, f.away].includes('p1') && f.status === 'sin_fecha')).toHaveLength(0);
  });

  it('con 3 de 5, sus rivales pendientes ganan 6-0, 6-0', () => {
    const s = withdrawPair(withPlayed(3), 'p1', 'a1', NOW).state;
    for (const rival of ['p5', 'p6']) {
      expect(standings(s, 0).find((r) => r.pairId === rival)).toMatchObject({ points: 3, gamesFor: 12, gamesAgainst: 0 });
    }
    expect(standings(s, 0).find((r) => r.pairId === 'p1')).toMatchObject({ points: 9, retired: true });
  });

  it('un resultado apuntado sigue su curso, salvo si se borra la cuenta', () => {
    const s = published('liga', 4);
    const { id, home, away } = s.fixtures[0];
    let dated = scheduleFixture(s, id, { matchId: 'm1', day: '2027-01-12', time: '19:30' }, playerOf(s, home), NOW).state;
    dated = reportResult(dated, 'm1', NOW).state;
    const kept = withdrawPair(dated, home!, playerOf(s, home), NOW);
    expect(fixture(kept.state, id).status).toBe('con_fecha');
    expect(kept.cancelMatches).toEqual([]);
    const gone = removeMember(dated, playerOf(s, home), 'borrado', NOW);
    expect(fixture(gone.state, id).result?.winner).toBe(away);
    expect(gone.cancelMatches).toEqual(['m1']);
  });
});

describe('torneo', () => {
  it('el ganador avanza y recibe aviso de su nuevo rival', () => {
    let s = published('torneo', 4);
    const [one, two] = open(s);
    s = play(s, one.id);
    s = play(s, two.id);
    const final = s.fixtures.find((f) => f.round === 2)!;
    expect([final.home, final.away, final.status]).toEqual([one.home, two.home, 'sin_fecha']);
    s = play(s, final.id);
    expect(s.competition).toMatchObject({ status: 'terminada', winners: [one.home] });
  });

  it('si se retira una pareja pasa su rival; si se retiran las dos, avanza el siguiente', () => {
    let s = published('torneo', 4);
    const [one, two] = open(s);
    s = withdrawPair(s, one.home!, ADMIN, NOW).state;
    expect(fixture(s, one.id).result?.winner).toBe(one.away);
    s = withdrawPair(s, two.home!, ADMIN, NOW).state;
    expect(s.competition.status).toBe('en_juego');
    s = withdrawPair(s, two.away!, ADMIN, NOW).state;
    expect(s.competition).toMatchObject({ status: 'terminada', winners: [one.away] });
  });

  it('un empate que llega cerrado queda por decidir', () => {
    const s = published('torneo', 4);
    const { id } = open(s)[0];
    expect(fixture(play(s, id, DRAW), id).status).toBe('por_decidir');
  });
});
