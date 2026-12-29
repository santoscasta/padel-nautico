/** Siembra, grupos, todos contra todos y cuadro. Funciones puras sobre ids. */
import { ELO_MIN } from '../level';
import { addDays, weekdayOf, type Day } from '../time';
import type { Elos, Pair } from './types';

const GROUP_SIZE = 6;
/** Con 7 parejas, un solo grupo (§9.1). */
const SINGLE_GROUP_MAX = 7;

const meanElo = (pair: Pair, elos: Elos): number =>
  pair.players.reduce<number>((sum, id) => sum + ((id && elos[id]) || ELO_MIN), 0) / 2;

/** De más a menos nivel; a igualdad, la inscripción más antigua. */
export function seeding(pairs: ReadonlyArray<Pair>, elos: Elos): ReadonlyArray<Pair> {
  return [...pairs].sort((a, b) =>
    meanElo(b, elos) - meanElo(a, elos)
    || (a.acceptedAt ?? 0) - (b.acceptedAt ?? 0)
    || a.id.localeCompare(b.id));
}

export function groupSizes(count: number): ReadonlyArray<number> {
  const groups = count <= SINGLE_GROUP_MAX ? 1 : Math.ceil(count / GROUP_SIZE);
  const base = Math.floor(count / groups);
  return Array.from({ length: groups }, (_, i) => base + (i < count % groups ? 1 : 0));
}

/** Bloques seguidos de la siembra: el primer grupo es el de más nivel. */
export function intoGroups<T>(seeded: ReadonlyArray<T>): ReadonlyArray<ReadonlyArray<T>> {
  const sizes = groupSizes(seeded.length);
  return sizes.map((size, i) => {
    const from = sizes.slice(0, i).reduce((sum, n) => sum + n, 0);
    return seeded.slice(from, from + size);
  });
}

/** Método del círculo, a una vuelta. Con número impar, cada uno descansa una ronda. */
export function roundRobin(
  ids: ReadonlyArray<string>,
): ReadonlyArray<ReadonlyArray<readonly [string, string]>> {
  const ring: ReadonlyArray<string | null> = ids.length % 2 ? [...ids, null] : ids;
  const [first, ...rest] = ring;
  return Array.from({ length: ring.length - 1 }, (_, round) => {
    const turned = [first, ...rest.slice(rest.length - round), ...rest.slice(0, rest.length - round)];
    return Array.from({ length: ring.length / 2 }, (__, i) => [turned[i], turned[turned.length - 1 - i]] as const)
      .filter((m): m is readonly [string, string] => m[0] !== null && m[1] !== null);
  });
}

export const bracketSize = (count: number): number => 2 ** Math.max(2, Math.ceil(Math.log2(count)));

/** Cabezas de serie en el orden del cuadro: 1-8, 4-5, 2-7, 3-6. */
export function bracketOrder(size: number): ReadonlyArray<number> {
  if (size <= 1) return [1];
  return bracketOrder(size / 2).flatMap((seed) => [seed, size + 1 - seed]);
}

/** Domingo en que acaba la ronda. */
export const roundDeadline = (startsOn: Day, round: number, weeks: number): Day =>
  addDays(startsOn, round * weeks * 7 - 1);

export function sundayFrom(day: Day): Day {
  return weekdayOf(day) === 'domingo' ? day : sundayFrom(addDays(day, 1));
}

export function mondayFrom(day: Day): Day {
  return weekdayOf(day) === 'lunes' ? day : mondayFrom(addDays(day, 1));
}
