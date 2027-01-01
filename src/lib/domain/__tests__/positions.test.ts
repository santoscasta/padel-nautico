import { describe, expect, it } from 'vitest';
import * as c from '../commands';
import { canSeal, slotAt, teamsFromSeats } from '../match';
import { arrangeSeats } from '../positions';
import { HOUR, startOf } from '../time';
import { at, ctx, FOUR, match, person, SATURDAY, TEAMS, WIN } from './helpers';

const now = at('2026-12-24', '10:00');
const start = at(SATURDAY, '19:30');
const full = match(FOUR);
const played = match(FOUR, { status: 'por_resultado', tickedAt: start });
const CROSSED = { a: ['a', 'c'], b: ['b', 'd'] } as const;
const seatsOf = (m: typeof full) => [1, 2, 3, 4].map((n) => slotAt(m, n as 1)?.memberId ?? null);

describe('cambiar las posiciones', () => {
  it('cualquiera que juega las cambia con el partido completo y se avisa a los demás de las parejas', () => {
    const out = arrangeSeats(full, 'b', ['a', 'c', 'b', 'd'], ctx(now));
    expect(seatsOf(out.match)).toEqual(['a', 'c', 'b', 'd']);
    expect(out.notices.map((n) => n.to).toSorted()).toEqual(['a', 'c', 'd']);
    expect(out.notices[0]).toMatchObject({ kind: 'posiciones', mail: false });
    expect(out.match.formerPairs).toEqual([['a', 'b'], ['c', 'd']]);
  });
  it('cambiar de lado dentro de la pareja no avisa a nadie, y dejarlo igual no cambia nada', () => {
    expect(arrangeSeats(full, 'a', ['b', 'a', 'd', 'c'], ctx(now)).notices).toEqual([]);
    expect(arrangeSeats(full, 'a', ['c', 'd', 'a', 'b'], ctx(now)).notices).toEqual([]);
    expect(arrangeSeats(full, 'a', ['a', 'b', 'c', 'd'], ctx(now)).match).toBe(full);
  });
  it('también se puede después de jugar, hasta que alguien apunta el resultado', () => {
    const after = arrangeSeats(played, 'c', ['a', 'c', 'b', 'd'], ctx(start + 2 * HOUR)).match;
    expect(seatsOf(after)).toEqual(['a', 'c', 'b', 'd']);
    const proposed = c.propose(after, 'a', CROSSED, WIN, ctx(start + 2 * HOUR)).match;
    expect(() => arrangeSeats(proposed, 'a', ['a', 'b', 'c', 'd'], ctx(start + 3 * HOUR))).toThrow('ya está apuntado');
    expect(() => arrangeSeats(match(FOUR, { status: 'cancelado' }), 'a', ['a', 'c', 'b', 'd'], ctx(now))).toThrow();
  });
  it('moverlas después de jugar no deja que dos compañeros cierren un resultado entre ellos', () => {
    const once = arrangeSeats(played, 'a', ['a', 'c', 'b', 'd'], ctx(start + HOUR)).match;
    const twice = arrangeSeats(once, 'a', ['c', 'a', 'd', 'b'], ctx(start + HOUR)).match;
    expect(twice.formerPairs).toEqual([['a', 'b'], ['c', 'd']]);
    const proposed = c.propose(twice, 'a', CROSSED, WIN, ctx(start + 2 * HOUR)).match;
    expect([canSeal(proposed, 'b'), canSeal(proposed, 'd')]).toEqual([false, true]);
  });
  it('con una plaza libre también sirve para moverse a ella', () => {
    const three = match(['a', 'b', 'c']);
    expect(seatsOf(arrangeSeats(three, 'a', ['a', null, 'c', 'b'], ctx(now)).match)).toEqual(['a', null, 'c', 'b']);
  });
  it('solo quien juega, con las mismas personas, y no en un cruce', () => {
    expect(() => arrangeSeats(full, 'z', ['a', 'c', 'b', 'd'], ctx(now))).toThrow('quienes juegan');
    for (const bad of [['a', 'a', 'b', 'c'], ['a', 'b', 'c', null], ['a', 'b', 'c', 'z'], ['a', 'b', 'c']]) {
      expect(() => arrangeSeats(full, 'a', bad, ctx(now))).toThrow('ha cambiado');
    }
    const fixture = { competitionId: 'x', fixtureId: 'y', title: 'Liga', decisive: false, teams: TEAMS };
    expect(() => arrangeSeats(match(FOUR, { fixture }), 'a', ['a', 'c', 'b', 'd'], ctx(now))).toThrow();
  });
  it('cambiarlas justo antes de empezar y apuntar otras falsas tampoco deja confirmar a su compañero', () => {
    const moved = arrangeSeats(full, 'a', ['a', 'c', 'b', 'd'], ctx(start - 60_000)).match;
    const fake = { a: ['a', 'd'], b: ['b', 'c'] } as const;
    const proposed = c.propose({ ...moved, status: 'por_resultado' }, 'a', fake, WIN, ctx(start + 2 * HOUR)).match;
    expect(canSeal(proposed, 'b')).toBe(false);
  });
  it('tampoco si las parejas se cambiaron cuando aún faltaba gente', () => {
    const three = arrangeSeats(match(['a', 'b', 'c']), 'a', ['a', 'c', 'b', null], ctx(now)).match;
    expect(three.formerPairs).toEqual([['a', 'b']]);
    const four = c.join(three, 'd', 4, ctx(now)).match;
    const proposed = c.propose({ ...four, status: 'por_resultado' }, 'a', CROSSED, WIN, ctx(start + 2 * HOUR)).match;
    expect([canSeal(proposed, 'b'), canSeal(proposed, 'd')]).toEqual([false, true]);
  });
  it('para el nivel cuenta la formación del resultado, no la del principio', () => {
    const moved = arrangeSeats(played, 'b', ['a', 'c', 'b', 'd'], ctx(start + HOUR)).match;
    const proposed = c.propose(moved, 'a', teamsFromSeats(moved) ?? TEAMS, WIN, ctx(start + 2 * HOUR)).match;
    const { levels } = c.confirm(proposed, 'd', ctx(start + 3 * HOUR));
    expect(levels.filter((l) => l.after > l.before).map((l) => l.memberId).toSorted()).toEqual(['a', 'c']);
    expect(levels.filter((l) => l.after < l.before).map((l) => l.memberId).toSorted()).toEqual(['b', 'd']);
  });
  it('si otro las ha cambiado mientras tanto, no se pisa su cambio', () => {
    const seen = ['a', 'b', 'c', 'd'];
    const moved = arrangeSeats(full, 'b', ['a', 'c', 'b', 'd'], ctx(now), seen).match;
    expect(() => arrangeSeats(moved, 'a', ['b', 'a', 'c', 'd'], ctx(now), seen)).toThrow('ha cambiado');
  });
  describe('en un mixto', () => {
    const people = FOUR.map((id, i) => ({ ...person(id), gender: i % 2 === 0 ? 'mujer' as const : 'hombre' as const }));
    const mixed = match(FOUR, { kind: 'mixto' });
    it('cada pareja puede cambiar de revés a derecha, y se cambian parejas de mujer y hombre', () => {
      expect(seatsOf(arrangeSeats(mixed, 'a', ['b', 'a', 'c', 'd'], ctx(now, people)).match)).toEqual(['b', 'a', 'c', 'd']);
      expect(seatsOf(arrangeSeats(mixed, 'a', ['d', 'a', 'c', 'b'], ctx(now, people)).match)).toEqual(['d', 'a', 'c', 'b']);
      expect(() => arrangeSeats(mixed, 'a', ['a', 'c', 'b', 'd'], ctx(now, people))).toThrow('una mujer y un hombre');
    });
    it('si alguien se va de una pareja cambiada de lado, la plaza libre sigue siendo de su género', () => {
      const flipped = arrangeSeats(mixed, 'a', ['b', 'a', 'c', 'd'], ctx(now, people)).match;
      expect(seatsOf(c.leave(flipped, 'a', ctx(now, people)).match)).toEqual([null, 'b', 'c', 'd']);
      expect(seatsOf(c.leave(flipped, 'b', ctx(now, people)).match)).toEqual(['a', null, 'c', 'd']);
    });
    it('quien se mueve a otra pareja deja libre una plaza de su género', () => {
      const three = match(['a', 'b', 'c'], { kind: 'mixto' });
      const flipped = arrangeSeats(three, 'a', ['b', 'a', 'c', null], ctx(now, people)).match;
      expect(seatsOf(c.moveSeat(flipped, 'b', 4, ctx(now, people)).match)).toEqual(['a', null, 'c', 'b']);
    });
  });
  it('la plaza guardada a una pareja sigue a su lado', () => {
    const held = c.joinPair(match(['a']), 'b', 3, 'c', ctx(now)).match;
    expect(() => arrangeSeats(held, 'a', ['a', 'b', null, null], ctx(now))).toThrow('guardada');
    expect(seatsOf(arrangeSeats(held, 'a', ['b', null, 'a', null], ctx(now)).match)).toEqual(['b', null, 'a', null]);
  });
  it('a la hora del partido ya ha empezado, pero aún no hay resultado', () => {
    expect(() => arrangeSeats(full, 'a', ['a', 'c', 'b', 'd'], ctx(startOf(full)))).not.toThrow();
  });
});
