import { expect, it } from 'vitest';
import { at } from '@/lib/domain/__tests__/helpers';
import { draftsOf, winnersLine } from '../notice-text';
import type { CompetitionState, DecisionOutcome, Notice, Pair } from '../types';

const pair = (id: string, players: readonly [string, string]): Pair => ({
  id, players, status: 'inscrita', inviteCode: null, proposedBy: players[0], createdAt: 0, acceptedAt: 0,
  seed: null, group: null, retiredAt: null, annulled: false,
});
const state = {
  competition: { id: 'c1', name: 'Copa' }, pairs: [pair('p1', ['ana', 'bea']), pair('p2', ['cloe', 'dani'])],
  fixtures: [{ id: 'f1', home: 'p1', away: 'p2' }],
} as unknown as CompetitionState;
const NAMES: Record<string, string> = { ana: 'Ana P.', bea: 'Bea V.', cloe: 'Cloe S.', dani: 'Inés N.' };
const base = { competitionId: 'c1', competition: 'Copa' };
const cruce = { ...base, fixtureId: 'f1', round: 1, deadline: '2027-01-10' };
const date = { ...cruce, matchId: 'm1', matchAt: at('2027-01-06', '19:30') };

const CASES: ReadonlyArray<readonly [Notice, string, string]> = [
  [{ kind: 'pareja_propuesta', to: ['x'], data: { ...base, pairId: 'p1', by: 'ana' } }, 'Te proponen jugar en pareja: Copa.', '/app/competiciones/c1'],
  [{ kind: 'pareja_aceptada', to: ['x'], data: { ...base, pairId: 'p1', by: 'bea', reserve: true } }, 'Hay novedades sobre tu pareja en Copa.', '/app/competiciones/c1'],
  [{ kind: 'pareja_rechazada', to: ['x'], data: { ...base, pairId: 'p1', by: 'bea' } }, 'Hay novedades sobre tu pareja en Copa.', '/app/competiciones/c1'],
  [{ kind: 'pareja_retirada', to: ['x'], data: { ...base, pairId: 'p1', by: 'bea' } }, 'Hay novedades sobre tu pareja en Copa.', '/app/competiciones/c1'],
  [{ kind: 'cruces_publicados', to: ['x'], data: { ...cruce, pairId: 'p1' } }, 'Ya tienes rival en Copa. Tenéis hasta el domingo 10 de enero para jugarlo.', '/app/competiciones/c1'],
  [{ kind: 'rival_nuevo', to: ['x'], data: { ...cruce, pairId: 'p1' } }, 'Ya tienes rival en Copa. Tenéis hasta el domingo 10 de enero para jugarlo.', '/app/competiciones/c1'],
  [{ kind: 'fecha_propuesta', to: ['x'], data: { ...date, by: 'ana' } }, 'Te proponen fecha para Copa: miércoles 6, 19:30.', '/app/partidos/m1'],
  [{ kind: 'fecha_descartada', to: ['x'], data: { ...date, by: 'ana' } }, 'Hay que buscar otra fecha para Copa.', '/app/competiciones/c1'],
  [{ kind: 'cruce_sin_fecha', to: ['x'], data: cruce }, 'Falta poner fecha a tu cruce de Copa.', '/app/competiciones/c1'],
  [{ kind: 'cruce_decidido', to: ['x'], data: { ...cruce, outcome: 'gana', winner: 'p1' } }, 'Hay novedades sobre vuestro cruce de Copa.', '/app/competiciones/c1'],
  [{ kind: 'por_decidir', to: ['x'], data: { ...cruce, decideBy: date.matchAt } }, 'Hay algo por decidir en Copa.', '/app/admin?seccion=competiciones'],
  [{ kind: 'inscripcion_cerrada', to: ['x'], data: { ...base, closesOn: '2027-01-10', pairs: 5 } }, 'Hay algo por decidir en Copa.', '/app/admin?seccion=competiciones'],
  [{ kind: 'competicion_terminada', to: ['x'], data: { ...base, winners: ['p2'] } }, 'Copa ha terminado.', '/app/competiciones/c1'],
  [{ kind: 'competicion_cancelada', to: ['x'], data: { ...base, reason: 'Obras.' } }, 'Se ha cancelado Copa.', '/app/competiciones/c1'],
];

it.each(CASES)('%o', (notice, push, href) => {
  const [draft] = draftsOf(state, [notice], { nameOf: (id) => NAMES[id] });
  expect(draft).toMatchObject({ to: 'x', mail: true, href, push: { text: push } });
  expect(draft.push?.text).not.toMatch(/Ana|Bea|Cloe|Inés|Obras/);
  expect(draft.text).not.toMatch(/\.\.|undefined/);
});

it('en la campana sí van los nombres, y descartar una fecha es urgente', () => {
  const nameOf = (id: string) => NAMES[id];
  const [ended] = draftsOf(state, [CASES[12][0]], { nameOf });
  expect(ended.text).toBe('Copa ha terminado. Ganan Cloe S. e Inés N.');
  const [dropped] = draftsOf(state, [CASES[7][0]], { nameOf, dateNote: ' Ana P. tiene que anular la pista 2.' });
  expect(dropped.push?.starts).toBe(date.matchAt);
  expect(dropped.text).toBe('Hay que buscar otra fecha para Copa: la del miércoles 6, 19:30 no sale. Ana P. tiene que anular la pista 2.');
});

it('cuenta cómo se ha decidido un cruce', () => {
  const nameOf = (id: string) => NAMES[id];
  const bell = (outcome: DecisionOutcome, winner: string | null = null) =>
    draftsOf(state, [{ kind: 'cruce_decidido', to: ['x'], data: { ...cruce, outcome, winner } }], { nameOf })[0].text;
  expect(bell('mas_dias')).toBe('Tenéis 7 días más para vuestro cruce de Copa: hasta el domingo 10 de enero.');
  expect(bell('gana', 'p1')).toBe('Un administrador ha decidido vuestro cruce de Copa. Ganan Ana P. y Bea V., sin jugar.');
  expect(bell('sin_jugar')).toBe('Un administrador ha dejado sin jugar vuestro cruce de Copa.');
  expect(bell('plazo')).toBe('Vuestro cruce de Copa se ha cerrado sin jugarse. Míralo en Pádel Náutico.');
});

it('con varios grupos dice quién gana cada uno', () => {
  expect(winnersLine(state, ['p1', null, 'p2'], (id) => NAMES[id])).toBe('Grupo A: ganan Ana P. y Bea V. Grupo C: ganan Cloe S. e Inés N.');
});
