import type { Ctx, Person } from '../advance';
import { NO_EXTRA, type Match, type Seat, type Teams } from '../match';
import { instant } from '../time';

export const SATURDAY = '2026-12-26';
export const at = (day: string, clock: string): number => instant(day, clock);

export const person = (id: string, elo = 1200, rated = 10): Person => ({ id, name: `${id.toUpperCase()}.`, elo, rated, gender: 'nd' });

export function ctx(now: number, people: ReadonlyArray<Person> = [], admins: ReadonlyArray<string> = ['admin']): Ctx {
  return { now, admins, person: (id) => people.find((p) => p.id === id) ?? person(id) };
}

export function match(ids: ReadonlyArray<string> = ['a'], patch: Partial<Match> = {}): Match {
  const createdAt = at('2026-12-21', '10:00');
  return {
    ...NO_EXTRA, id: 'm1', code: 'codigo', day: SATURDAY, time: '19:30', visibility: 'abierto', range: { min: 25, max: 35 },
    kind: 'todos', organizerId: ids[0], bookerId: ids[0],
    players: ids.map((memberId, i) => ({ memberId, seat: (i + 1) as Seat, joinedAt: createdAt + i })),
    court: { state: 'sin_reservar', number: null, holderId: null }, status: 'programado',
    proposal: null, counter: null, final: null, reviewAt: null, reason: null, createdAt, tickedAt: createdAt, version: 1,
    ...patch,
  };
}

export const FOUR = ['a', 'b', 'c', 'd'] as const;
export const TEAMS: Teams = { a: ['a', 'b'], b: ['c', 'd'] };
export const WIN = [{ a: 6, b: 4 }, { a: 6, b: 3 }];
