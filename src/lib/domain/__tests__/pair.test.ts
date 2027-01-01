import { describe, expect, it } from 'vitest';
import { join, joinPair, leave, moveSeat, stopWaiting } from '../commands';
import { HOUR } from '../time';
import { expireOffers, restartTurns, seatsFor, waiterOf } from '../waitlist';
import { at, ctx, match } from './helpers';

const now = at('2026-12-24', '10:00');
const one = match(['a']);

describe('unirse en pareja', () => {
  it('quien se une entra y a la otra persona se le guarda una plaza dos horas', () => {
    const out = joinPair(one, 'b', 3, 'c', ctx(now));
    expect(out.match.players.map((p) => p.memberId)).toEqual(['a', 'b']);
    expect(out.match.waiting).toEqual([{ memberId: 'c', since: now, until: now + 2 * HOUR, by: 'b' }]);
    expect(seatsFor(out.match, null)).toBe(1);
    const told = out.notices.find((n) => n.to === 'c');
    expect(told).toMatchObject({ kind: 'turno', mail: true });
    expect(told?.text).toContain('te guarda una plaza');
  });
  it('si acepta, entra; si no quiere, la plaza queda libre', () => {
    const held = joinPair(one, 'b', 3, 'c', ctx(now)).match;
    expect(join(held, 'c', 4, ctx(now)).match.players).toHaveLength(3);
    const no = stopWaiting(held, 'c', ctx(now));
    expect(seatsFor(no.match, null)).toBe(2);
    expect(no.notices).toContainEqual(expect.objectContaining({ to: 'b', kind: 'invitacion_no' }));
  });
  it('si no contesta, la plaza se libera al vencer', () => {
    const held = joinPair(one, 'b', 3, 'c', ctx(now)).match;
    expect(seatsFor(expireOffers(held, now + 2 * HOUR).match, null)).toBe(2);
  });
  it('la plaza guardada es la de al lado: nadie más puede ocuparla', () => {
    const held = joinPair(one, 'b', 3, 'c', ctx(now)).match;
    expect(() => join(held, 'x', 4, ctx(now))).toThrow('guardada para la pareja');
    expect(() => moveSeat(held, 'a', 4, ctx(now))).toThrow('guardada para la pareja');
    expect(join(held, 'x', 2, ctx(now)).match.players).toHaveLength(3);
    expect(() => joinPair(one, 'b', 2, 'c', ctx(now))).toThrow('de al lado');
  });
  it('quien la guarda no puede cambiarse al lado de otra persona, pero sí de lado', () => {
    const held = joinPair(one, 'b', 3, 'c', ctx(now)).match;
    expect(() => moveSeat(held, 'b', 2, ctx(now))).toThrow('Guardas plaza a tu pareja');
    const swapped = moveSeat(held, 'b', 4, ctx(now)).match;
    expect(() => join(swapped, 'x', 3, ctx(now))).toThrow('guardada para la pareja');
    expect(join(swapped, 'c', 3, ctx(now)).match.players).toHaveLength(3);
  });
  it('si quien la guarda se da de baja, la plaza se libera y se le dice', () => {
    const out = leave(joinPair(one, 'b', 3, 'c', ctx(now)).match, 'b', ctx(now));
    expect(out.match.waiting).toEqual([]);
    expect(out.notices.find((n) => n.to === 'c')?.text).toContain('ya no te guarda');
    expect(() => joinPair(out.match, 'b', 3, 'c', ctx(now))).toThrow('Ya has invitado');
  });
  it('a quien ha silenciado no le llega nada y quien invita no lo nota', () => {
    const plain = joinPair(one, 'b', 3, 'c', ctx(now));
    const quiet = joinPair(one, 'b', 3, 'c', ctx(now), true);
    expect(quiet.notices.filter((n) => n.to === 'c')).toEqual([]);
    expect(quiet.notices).toEqual(plain.notices.filter((n) => n.to !== 'c'));
    expect(seatsFor(quiet.match, null)).toBe(seatsFor(plain.match, null));
    expect(waiterOf(quiet.match, 'c')).toBeNull();
    const ended = expireOffers(quiet.match, now + 2 * HOUR);
    expect(ended.notices).toEqual([]);
    expect(ended.match.missed).toEqual([]);
    expect(restartTurns(quiet.match, now).notices).toEqual([]);
  });
  it('hacen falta dos plazas sin guardar', () => {
    const three = match(['a', 'x', 'y']);
    expect(() => joinPair(three, 'b', 4, 'c', ctx(now))).toThrow('Solo queda una plaza');
  });
  it('muy cerca del partido ya no se guardan plazas', () => {
    expect(() => joinPair(one, 'b', 3, 'c', ctx(at('2026-12-26', '17:00')))).toThrow('Falta muy poco');
  });
});
