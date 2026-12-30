import { describe, expect, it } from 'vitest';
import { at, FOUR, match } from '@/lib/domain/__tests__/helpers';
import type { Match } from '@/lib/domain/match';
import { hopesOf, myTasks } from '../my-tasks';

const now = at('2026-12-25', '10:00');
const who = { id: 'a', elo: 1300, level: 35, gender: 'nd' as const };
const withId = (id: string, m: Match): Match => ({ ...m, id });
const wait = (until: number | null) => [{ memberId: 'a', since: now, until }];
const booking = withId('reserva', match(['a', 'b']));
const result = withId('resultado', match([...FOUR], { day: '2026-12-24', status: 'por_resultado' }));
const held = withId('plaza', match(['b', 'c', 'd'], { day: '2026-12-29', waiting: wait(at('2026-12-25', '13:00')) }));
const input = { mine: [result, booking], hopeful: [held], excused: [], who, now, fixtures: [{ id: 'f', href: '/app/x', text: 'Pon fecha a tu cruce', title: 'Copa' }] };

describe('lo que te toca, por urgencia', () => {
  it('la plaza que caduca va primero; luego la pista, el resultado y los torneos', () => {
    const tasks = myTasks(input);
    expect(tasks.map((t) => t.id)).toEqual(['plaza', 'reserva', 'resultado', 'f']);
    expect(tasks[0]).toMatchObject({ text: 'Tienes plaza: contesta', detail: 'Martes 29, 19:30 · Hasta las 13:00', soon: true, match: 'plaza' });
    expect(tasks[3]).toMatchObject({ match: null, soon: false, detail: 'Copa' });
  });
  it('no pide el resultado a quien ha dicho que alguien no vino', () => {
    expect(myTasks({ ...input, excused: ['resultado'] }).map((t) => t.id)).not.toContain('resultado');
  });
  it('quien solo espera no tiene nada que hacer', () => {
    const full = withId('llena', match(['b', 'c', 'd', 'e'], { day: '2026-12-29', waiting: wait(null) }));
    expect(myTasks({ ...input, mine: [], fixtures: [], hopeful: [full] })).toEqual([]);
    expect(hopesOf({ ...input, mine: [], hopeful: [full] }).waiting).toEqual([full]);
  });
});
