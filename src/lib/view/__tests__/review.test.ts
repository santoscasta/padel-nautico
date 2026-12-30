import { describe, expect, it } from 'vitest';
import { closeWith } from '@/lib/domain/advance';
import { formatLevelFine } from '@/lib/domain/level';
import { NO_EXTRA, type Match, type Proposal, type Teams } from '@/lib/domain/match';
import type { SetScore } from '@/lib/domain/score';
import type { Member } from '@/lib/store/types';
import type { People } from '../match-view';
import { reviewOf } from '../review';

const member = (id: string, firstName: string, elo: number, rated: number): Member => ({
  id, status: 'aprobado', role: 'socio', firstName, lastName: `Ejemplo${id}`, memberNumber: null, gender: 'nd', email: null,
  elo, rated, played: 0, won: 0, mail: true, photo: null, reason: null, requestedAt: 0, decidedAt: 0,
});
const people: People = new Map([
  member('p', 'Pablo', 1360, 7), member('r', 'Raúl', 1240, 16), member('e', 'Elena', 1320, 11), member('m', 'Marta', 1300, 14),
].map((x) => [x.id, x]));
const TEAMS: Teams = { a: ['p', 'r'], b: ['e', 'm'] };
const set = (a: number, b: number): SetScore => ({ a, b });
const version = (sets: ReadonlyArray<SetScore>, teams: Teams = TEAMS): Proposal => ({ by: teams.a[0], at: 0, teams, sets });
const WIN = version([set(6, 2), set(7, 5)]);
const DRAW = version([set(6, 2), set(5, 7)]);

const match = (proposal: Proposal, counter: Proposal, patch: Partial<Match> = {}): Match => ({
  ...NO_EXTRA, id: 'x', code: 'c', day: '2026-12-27', time: '18:00', visibility: 'abierto', range: { min: 10, max: 70 }, kind: 'todos',
  organizerId: 'p', bookerId: 'p', players: (['p', 'r', 'e', 'm'] as const).map((memberId, i) => ({ memberId, seat: ([1, 2, 3, 4] as const)[i], joinedAt: 0 })),
  court: { state: 'reservada', number: 1, holderId: 'p' }, status: 'en_revision', proposal, counter, final: null, reviewAt: 0, reason: null,
  createdAt: 0, tickedAt: 0, version: 1, ...patch,
});
const review = (proposal: Proposal, counter: Proposal, patch?: Partial<Match>) => {
  const found = reviewOf(match(proposal, counter, patch), people, 0);
  if (!found) throw new Error('sin versiones');
  return found;
};

describe('qué discrepa entre las dos versiones', () => {
  it('señala solo el set distinto', () => {
    const { summary, first, second } = review(WIN, DRAW);
    expect(summary).toBe('No coincide el set 2.');
    expect(first.mismatch).toEqual({ sets: [1], text: 'No coincide: set 2' });
    expect(second.mismatch).toEqual({ sets: [1], text: 'No coincide: set 2' });
  });

  it('si una versión tiene un set de más, dice en cuál falta', () => {
    const { summary, first, second } = review(DRAW, version([set(6, 3), set(5, 7), set(6, 4)]));
    expect(summary).toBe('No coinciden los sets 1 y 3.');
    expect(first.mismatch).toEqual({ sets: [0], text: 'No coinciden: sets 1 y 3 (el 3 no está en esta versión)' });
    expect(second.mismatch).toEqual({ sets: [0, 2], text: 'No coinciden: sets 1 y 3' });
  });

  it('las mismas parejas apuntadas al revés no son una discrepancia', () => {
    const { first, second } = review(WIN, version([set(2, 6), set(7, 5)], { a: ['m', 'e'], b: ['r', 'p'] }));
    expect(second.proposal.teams).toEqual(TEAMS);
    expect(second.proposal.sets).toEqual([set(6, 2), set(5, 7)]);
    expect(first.mismatch?.sets).toEqual([1]);
    expect(second.label).toBe('Validar 6–2, 5–7 · Empate');
  });

  it('si lo que cambia son las parejas, lo dice y no señala sets', () => {
    const { summary, first, second } = review(WIN, version(WIN.sets, { a: ['p', 'e'], b: ['r', 'm'] }));
    expect(summary).toBe('No coinciden las parejas. Mira quién jugó con quién en cada versión.');
    expect(first.mismatch).toEqual({ sets: [], text: 'No coinciden las parejas' });
    expect(second.label).toBe('Validar 6–2, 7–5 · Gana la pareja de Pablo y Elena');
  });

  it('si las dos apuntan lo mismo, también lo dice', () => {
    const { summary, first } = review(WIN, WIN);
    expect(summary).toBe('Las dos versiones apuntan lo mismo.');
    expect(first.mismatch).toBeNull();
  });
});

describe('qué valida cada botón', () => {
  it('lleva el marcador y quién gana, o el empate', () => {
    const { first, second } = review(WIN, DRAW);
    expect(first.label).toBe('Validar 6–2, 7–5 · Gana la pareja de Pablo y Raúl');
    expect(second.label).toBe('Validar 6–2, 5–7 · Empate');
    expect(first.versus).toBe('Pablo Ejemplop y Raúl Ejemplor contra Elena Ejemploe y Marta Ejemplom');
  });

  it('dos empates con parejas distintas no se llaman igual', () => {
    const { first, second } = review(DRAW, version(DRAW.sets, { a: ['p', 'e'], b: ['r', 'm'] }));
    expect(first.label).toBe('Validar 6–2, 5–7 · Empate de Pablo y Raúl contra Elena y Marta');
    expect(second.label).not.toBe(first.label);
  });

  it('con dos nombres iguales añade la inicial', () => {
    const twins: People = new Map([...people, ['r', member('r', 'Pablo', 1240, 16)]]);
    expect(reviewOf(match(WIN, DRAW), twins, 0)?.first.label).toContain('Gana la pareja de Pablo E. y Pablo E.');
  });
});

describe('efecto en el nivel', () => {
  it('es el mismo que al cerrar el partido, también con las parejas al revés', () => {
    const other = version([set(2, 6), set(5, 7)], { a: ['m', 'e'], b: ['r', 'p'] });
    const { second } = review(DRAW, other);
    const ctx = { now: 0, admins: [], person: (id: string) => {
      const p = people.get(id) as Member;
      return { id, name: '', elo: p.elo as number, rated: p.rated, gender: p.gender };
    } };
    const real = closeWith(match(DRAW, other), other, ctx).levels;
    expect(second.levels).toHaveLength(4);
    expect(second.levels.map((l) => [l.id, l.before, l.after]))
      .toEqual(real.map((l) => [l.memberId, formatLevelFine(l.before), formatLevelFine(l.after)]));
    expect(second.still).toBeNull();
  });

  it('un empate o un amistoso no mueven el nivel', () => {
    expect(review(WIN, DRAW).second).toMatchObject({ levels: [], still: 'Es un empate: no mueve el nivel de nadie.' });
    expect(review(WIN, DRAW, { friendly: true }).first).toMatchObject({ levels: [], still: 'Era un amistoso: no mueve el nivel de nadie.' });
  });
});

it('sin las dos versiones no hay nada que comparar', () => {
  expect(reviewOf(match(WIN, DRAW, { counter: null }), people, 0)).toBeNull();
});
