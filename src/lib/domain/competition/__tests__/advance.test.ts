import { describe, expect, it } from 'vitest';
import { advanceCompetition, nextCompetitionAt } from '../advance';
import { scheduleFixture } from '../fixtures';
import type { CompetitionState } from '../types';
import { ADMIN, at, ctx, enrolled, fixture, kinds, open, playerOf, published } from './helpers';

const run = (s: CompetitionState, now: number) => advanceCompetition(s, ctx(now));
const state = (s: CompetitionState, now: number) => run(s, now)?.state ?? s;

describe('inscripción', () => {
  it('avisa del cierre una vez y se cancela sola a los 7 días', () => {
    const s = enrolled('liga', 4);
    expect(nextCompetitionAt(s)).toBe(at('2027-01-09', '00:00'));
    const closed = run(s, at('2027-01-09', '09:00'))!;
    expect(closed.notices).toMatchObject([{ kind: 'inscripcion_cerrada', to: [ADMIN] }]);
    expect(run(closed.state, at('2027-01-15', '23:00'))).toBeNull();
    const gone = run(closed.state, at('2027-01-16', '00:00'))!;
    expect(gone.state.competition.status).toBe('cancelada');
    expect(kinds(gone)).toEqual(['competicion_cancelada']);
    expect(nextCompetitionAt(gone.state)).toBeNull();
  });
});

describe('plazos de los cruces', () => {
  it('recuerda 5 días antes a las 10:00 y deja por decidir al vencer', () => {
    const s = published('liga', 4);
    const reminded = run(s, at('2027-01-12', '10:00'))!;
    expect(kinds(reminded)).toEqual(['cruce_sin_fecha', 'cruce_sin_fecha']);
    expect(reminded.notices[0].to).toHaveLength(4);
    expect(run(reminded.state, at('2027-01-12', '11:00'))).toBeNull();
    const due = run(reminded.state, at('2027-01-18', '00:00'))!;
    expect(due.state.fixtures.filter((f) => f.status === 'por_decidir')).toHaveLength(2);
    expect(kinds(due)).toContain('por_decidir');
  });

  it('una fecha viva espera a su resultado', () => {
    const s = published('liga', 4);
    const { id, home } = s.fixtures[0];
    const dated = scheduleFixture(s, id, { matchId: 'm1', day: '2027-01-17', time: '19:30' }, playerOf(s, home), ctx(at('2027-01-12'))).state;
    expect(fixture(state(dated, at('2027-01-19')), id).status).toBe('con_fecha');
    const stuck = run(dated, at('2027-02-17'))!;
    expect(stuck.cancelMatches).toContain('m1');
  });

  it('en torneo sin decisión pasa quien propuso primero', () => {
    const s = published('torneo', 4);
    const { id, away } = open(s)[0];
    const dated = scheduleFixture(s, id, { matchId: 'm1', day: '2027-01-12', time: '19:30' }, playerOf(s, away), ctx(at('2027-01-11'))).state;
    const cancelled = { ...dated, fixtures: dated.fixtures.map((f) => (f.id === id ? { ...f, status: 'sin_fecha' as const, matchId: null, matchAt: null } : f)) };
    const after = state(cancelled, at('2027-01-25', '00:00'));
    expect(fixture(after, id).result?.winner).toBe(away);
    const other = open(s)[1];
    expect(fixture(after, other.id).result?.winner).toBeNull();
    expect(after.competition).toMatchObject({ status: 'terminada' });
  });

  it('la ronda siguiente dura al menos 7 días desde que se conocen los rivales', () => {
    const s = published('torneo', 4);
    const one = open(s)[0];
    const two = open(s)[1];
    const date = (st: CompetitionState, f: typeof one, m: string) =>
      scheduleFixture(st, f.id, { matchId: m, day: '2027-01-12', time: '19:30' }, playerOf(s, f.home), ctx(at('2027-01-11'))).state;
    const dated = date(date(s, one, 'm1'), two, 'm2');
    const cancelled = {
      ...dated,
      fixtures: dated.fixtures.map((f) => (f.matchId ? { ...f, status: 'sin_fecha' as const, matchId: null, matchAt: null } : f)),
    };
    const after = state(cancelled, at('2027-01-25', '00:00'));
    const final = after.fixtures.find((f) => f.round === 2)!;
    expect(final).toMatchObject({ status: 'sin_fecha', deadline: '2027-01-31' });
    expect(final.home).not.toBeNull();
  });
});

describe('sin que nadie actúe (criterio 31)', () => {
  it.each([['liga', 24], ['liga', 7], ['torneo', 16], ['torneo', 5]] as const)('%s de %i llega a terminada', (format, n) => {
    const s = published(format, n);
    const out = run(s, at('2028-01-01'))!;
    expect(out.state.competition.status).toBe('terminada');
    expect(kinds(out)).toContain('competicion_terminada');
    expect(run(out.state, at('2028-01-01'))).toBeNull();
    expect(nextCompetitionAt(out.state)).toBeNull();
  });

  it('da lo mismo avanzar a saltos que de una vez', () => {
    const s = published('torneo', 6);
    let stepped = s;
    for (let t = nextCompetitionAt(stepped); t !== null; t = nextCompetitionAt(stepped)) stepped = state(stepped, t);
    expect(stepped).toEqual(state(s, at('2028-01-01')));
  });
});
