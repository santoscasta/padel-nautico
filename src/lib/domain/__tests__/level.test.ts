import { describe, expect, it } from 'vitest';
import {
  eloFromAnswers, eloOf, formatLevel, formatLevelFine, inRange, levelBand, levelOf, QUESTIONS, rangeAround,
} from '../level';
import { rate } from '../rating';

describe('nivel', () => {
  it('convierte entre ELO y nivel redondeando la mitad hacia arriba', () => {
    expect(formatLevel(800)).toBe('1,0');
    expect(formatLevel(1340)).toBe('3,7');
    expect(formatLevel(2000)).toBe('7,0');
    expect(levelOf(989)).toBe(19);
    expect(levelOf(990)).toBe(20);
    expect(formatLevelFine(1284)).toBe('3,42');
    for (let t = 10; t <= 70; t += 1) expect(levelOf(eloOf(t))).toBe(t);
  });

  it('nombra los niveles en los cortes del diseño', () => {
    expect([989, 990, 1189, 1190, 1390, 1590, 1789, 1790].map((e) => levelBand(e).name)).toEqual([
      'Iniciación', 'Básico', 'Básico', 'Medio', 'Medio alto', 'Avanzado', 'Avanzado', 'Competición',
    ]);
  });

  it('puntúa el cuestionario', () => {
    expect(eloFromAnswers([2, 2, 2, 2, 1])).toBe(1340);
    expect(eloFromAnswers([0, 0, 0, 0, 0])).toBe(800);
    expect(eloFromAnswers([3, 3, 3, 3, 3])).toBe(1700);
    expect(eloFromAnswers([0, 0, 0, 0])).toBeNull();
    expect(eloFromAnswers([0, 0, 0, 0, 4])).toBeNull();
    expect(QUESTIONS).toHaveLength(5);
  });

  it('calcula y recorta el rango', () => {
    expect(rangeAround(1280, 'parecido')).toEqual({ min: 29, max: 39 });
    expect(rangeAround(800, 'amplio')).toEqual({ min: 10, max: 20 });
    expect(rangeAround(1280, 'cualquiera')).toEqual({ min: 10, max: 70 });
    expect(inRange(eloOf(28), { min: 29, max: 39 })).toBe(false);
    expect(inRange(eloOf(29), { min: 29, max: 39 })).toBe(true);
  });
});

describe('movimiento del nivel', () => {
  const team = (rated: number, elo = 1200) => ['x', 'y'].map((id) => ({ id: id + rated + elo, elo, rated }));

  it('mueve 16 puntos entre iguales estables y 24 entre provisionales', () => {
    expect(rate(team(10), team(11), 'a').map((c) => c.after)).toEqual([1216, 1216, 1184, 1184]);
    expect(rate(team(9), team(8), 'b').map((c) => c.after)).toEqual([1176, 1176, 1224, 1224]);
  });

  it('no mueve a nadie en un empate y respeta los topes', () => {
    expect(rate(team(10), team(3), null).every((c) => c.before === c.after && c.outcome === 'empata')).toBe(true);
    expect(rate(team(0, 800), team(1, 800), 'b')[0].after).toBe(800);
    expect(rate(team(0, 2000), team(1, 2000), 'a')[0].after).toBe(2000);
  });
});
