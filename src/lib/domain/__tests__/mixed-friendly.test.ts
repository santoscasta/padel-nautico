import { describe, expect, it } from 'vitest';
import { joinBlock, waitBlock } from '../access';
import { advance, type Person } from '../advance';
import { join, leave, moveSeat, wait } from '../commands';
import type { Gender, Match, Seat } from '../match';
import { isMyTurn } from '@/lib/view/next-step';
import { seatsFor, waiterOf } from '../waitlist';
import { at, ctx, FOUR, match, person, SATURDAY, TEAMS, WIN } from './helpers';

const NOW = at('2026-12-22', '12:00');
const as = (id: string, gender: Gender): Person => ({ ...person(id), gender });
const people = [as('ana', 'mujer'), as('bea', 'mujer'), as('cruz', 'mujer'), as('hugo', 'hombre'), as('ivan', 'hombre'), as('juan', 'hombre'), as('nd', 'nd')];
const c = ctx(NOW, people);
const joiner = (id: string) => ({ id, elo: 1200, level: 30, gender: people.find((p) => p.id === id)!.gender });
const opts = { now: NOW, busyThatDay: false, hasLink: false };
const mixed = (seats: ReadonlyArray<readonly [string, Seat]>, patch: Partial<Match> = {}): Match => match(seats.map(([id]) => id), {
  kind: 'mixto', players: seats.map(([memberId, seat], i) => ({ memberId, seat, joinedAt: NOW + i })), ...patch,
});
const full = mixed([['ana', 1], ['hugo', 2], ['bea', 3], ['ivan', 4]]);

describe('mixtos', () => {
  it('cada plaza es de una mujer o de un hombre', () => {
    const m = mixed([['ana', 1]]);
    expect(() => join(m, 'hugo', 3, c)).toThrow('Esa plaza es para una mujer.');
    expect(() => join(m, 'bea', 2, c)).toThrow('Esa plaza es para un hombre.');
    expect(() => moveSeat(m, 'ana', 4, c)).toThrow('Esa plaza es para un hombre.');
    expect(join(m, 'hugo', 4, c).match.players).toHaveLength(2);
  });

  it('explica por qué no se puede entrar', () => {
    const m = mixed([['ana', 1], ['bea', 3], ['hugo', 2]]);
    expect(joinBlock(m, joiner('cruz'), opts)).toBe('La plaza libre es para un hombre.');
    expect(waitBlock(m, joiner('cruz'), opts)).toBeNull();
    expect(joinBlock(m, joiner('ivan'), opts)).toBeNull();
    expect(joinBlock(m, joiner('nd'), opts)).toContain('Editar perfil');
  });

  it('ofrece la plaza a la primera persona a la que le vale', () => {
    const waiting = ['cruz', 'juan'].reduce((m, id) => wait(m, id, c).match, full);
    const left = leave(waiting, 'ivan', c);
    expect(waiterOf(left.match, 'cruz')?.until).toBeNull();
    expect(waiterOf(left.match, 'juan')?.until).not.toBeNull();
    expect(left.notices.filter((n) => n.kind === 'turno').map((n) => n.to)).toEqual(['juan']);
    expect([seatsFor(left.match, 'juan', 'hombre'), seatsFor(left.match, 'cruz', 'mujer')]).toEqual([1, 0]);
  });

  it('no falla si quien espera figura ahora con otro género', () => {
    const m = wait(mixed([['ana', 1], ['hugo', 2], ['ivan', 4]]), 'juan', c).match;
    expect(joinBlock(m, { ...joiner('juan'), gender: 'mujer' }, opts)).toBeNull();
  });

  it('si solo espera quien no cabe, la plaza queda para cualquiera', () => {
    const left = leave(wait(full, 'cruz', c).match, 'ivan', c);
    expect(left.notices.filter((n) => n.to === 'cruz')).toEqual([]);
    expect(left.match.announceAt).not.toBeNull();
    expect(seatsFor(left.match, 'juan', 'hombre')).toBe(1);
  });
});

describe('amistosos', () => {
  const proposal = { by: 'a', at: at(SATURDAY, '21:30'), teams: TEAMS, sets: WIN };
  const later = at('2026-12-30', '12:00');

  it('se cierran sin mover el nivel', () => {
    const out = advance(match(FOUR, { status: 'propuesto', friendly: true, proposal }), ctx(later));
    expect(out?.match.status).toBe('cerrado');
    expect(out?.levels).toEqual([]);
    expect(out?.notices.every((n) => n.text.includes('tu nivel no cambia'))).toBe(true);
  });

  it('sin acuerdo se quedan sin resultado, sin administrador', () => {
    const counter = { ...proposal, by: 'c' };
    const out = advance(match(FOUR, { status: 'discutido', friendly: true, proposal, counter }), ctx(later));
    expect(out?.match.status).toBe('sin_resultado');
    expect(out?.notices.some((n) => n.to === 'admin')).toBe(false);
  });

  it('no piden el resultado a nadie', () => {
    const played = match(FOUR, { status: 'por_resultado', tickedAt: at(SATURDAY, '19:30') });
    const now = at(SATURDAY, '22:00');
    expect([isMyTurn(played, 'a', now), isMyTurn({ ...played, friendly: true }, 'a', now)]).toEqual([true, false]);
    expect(advance({ ...played, friendly: true }, ctx(now))?.notices ?? []).toEqual([]);
  });
});
