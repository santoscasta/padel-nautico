import { expect, it } from 'vitest';
import { rate, type Rated } from '@/lib/domain/rating';
import { TEAMS } from '@/lib/domain/__tests__/helpers';
import { whyLevel } from '../level-why';

const people = (a: number, b: number, rated = 20): ReadonlyArray<Rated> =>
  [['a', a], ['b', a], ['c', b], ['d', b]].map(([id, elo]) => ({ id: String(id), elo: Number(elo), rated }));
const why = (who: ReadonlyArray<Rated>, winner: 'a' | 'b' | null, me: string) => whyLevel(rate(who.slice(0, 2), who.slice(2), winner), TEAMS, me);

it('explica el cambio según quién era el rival', () => {
  expect(why(people(1200, 1400), 'a', 'a')).toBe('Ganasteis a una pareja con más nivel, así que subes más.');
  expect(why(people(1200, 1400), 'a', 'c')).toBe('Perdisteis contra una pareja con menos nivel, así que bajas más.');
  expect(why(people(1200, 1400), 'b', 'a')).toBe('Perdisteis contra una pareja con más nivel, así que bajas poco.');
  expect(why(people(1200, 1400), 'b', 'c')).toBe('Ganasteis a una pareja con menos nivel, así que subes poco.');
  expect(why(people(1200, 1210), 'a', 'a')).toBe('Ganasteis a una pareja de un nivel parecido al vuestro.');
  expect(why(people(1200, 1210), 'a', 'd')).toBe('Perdisteis contra una pareja de un nivel parecido al vuestro.');
});

it('dice si el nivel era provisional, que se mueve más', () => {
  expect(why(people(1200, 1210, 3), 'a', 'a')).toBe('Ganasteis a una pareja de un nivel parecido al vuestro. Tu nivel era provisional y por eso cambia más deprisa.');
});

it('en los extremos de la escala explica por qué no se mueve', () => {
  expect(why(people(2000, 1900), 'a', 'a')).toBe('Ya tienes el nivel más alto de la escala, así que no sube.');
  expect(why(people(800, 900), 'b', 'a')).toBe('Ya tienes el nivel más bajo de la escala, así que no baja.');
});

it('no dice nada a quien no jugó, en un empate o si faltan datos', () => {
  expect(why(people(1200, 1200), 'a', 'x')).toBeNull();
  expect(why(people(1200, 1200), null, 'a')).toBeNull();
  expect(whyLevel(rate(people(1200, 1200).slice(0, 2), people(1200, 1200).slice(2), 'a').slice(0, 2), TEAMS, 'a')).toBeNull();
});
