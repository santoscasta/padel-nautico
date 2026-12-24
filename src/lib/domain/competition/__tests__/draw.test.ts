import { describe, expect, it } from 'vitest';
import { bracketOrder, groupSizes, roundRobin } from '../draw';
import { previewDraw, publishDraw } from '../publish';
import { ADMIN, at, ctx, elosFor, enrolled, PUBLISH, published } from './helpers';

const sizes = (count: number): number[] => {
  const s = published('liga', count);
  const groups = new Set(s.pairs.map((p) => p.group));
  return [...groups].map((g) => s.pairs.filter((p) => p.group === g).length);
};

describe('grupos de liga (criterio 25)', () => {
  it('reparte 13 en 5, 4 y 4, y deja 7 en uno', () => {
    expect(sizes(13)).toEqual([5, 4, 4]);
    expect(sizes(7)).toEqual([7]);
    expect(groupSizes(8)).toEqual([4, 4]);
    expect(groupSizes(24)).toEqual([6, 6, 6, 6]);
  });

  it('agrupa por nivel: las de más nivel van juntas en el primer grupo', () => {
    const s = published('liga', 8);
    expect(s.pairs.filter((p) => p.group === 0).map((p) => p.id)).toEqual(['p1', 'p2', 'p3', 'p4']);
  });

  it('a igual nivel va antes la inscripción más antigua', () => {
    const s = publishDraw(enrolled('liga', 4), {}, ADMIN, PUBLISH).state;
    expect(s.pairs.map((p) => p.seed)).toEqual([1, 2, 3, 4]);
  });
});

describe('todos contra todos (criterio 26)', () => {
  it('en un grupo de 5 hay 5 rondas, 10 cruces y ningún rival repetido', () => {
    const s = published('liga', 5);
    expect(s.fixtures).toHaveLength(10);
    expect(new Set(s.fixtures.map((f) => f.round)).size).toBe(5);
    expect(new Set(s.fixtures.map((f) => [f.home, f.away].sort().join())).size).toBe(10);
  });

  it('nadie juega dos veces en la misma ronda', () => {
    for (const n of [4, 5, 6, 7]) {
      const rounds = roundRobin(Array.from({ length: n }, (_, i) => `x${i}`));
      expect(rounds).toHaveLength(n % 2 ? n : n - 1);
      for (const round of rounds) expect(new Set(round.flat()).size).toBe(round.length * 2);
    }
  });

  it('cada ronda acaba en domingo', () => {
    const s = published('liga', 4);
    expect([...new Set(s.fixtures.map((f) => f.deadline))]).toEqual(['2027-01-17', '2027-01-24', '2027-01-31']);
  });
});

describe('cuadro del torneo (criterio 25)', () => {
  it('6 parejas dan cuadro de 8 y las dos de más nivel pasan la primera ronda', () => {
    const s = published('torneo', 6);
    const first = s.fixtures.filter((f) => f.round === 1);
    expect(first).toHaveLength(4);
    expect(first.filter((f) => f.bye).map((f) => f.result?.winner)).toEqual(['p1', 'p2']);
    expect(s.fixtures).toHaveLength(7);
  });

  it('coloca las cabezas de serie de la forma habitual', () => {
    expect(bracketOrder(4)).toEqual([1, 4, 2, 3]);
    expect(bracketOrder(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
    expect(bracketOrder(16).slice(0, 4)).toEqual([1, 16, 8, 9]);
  });
});

describe('publicación', () => {
  it('enseña la previsión sin cambiar nada', () => {
    const s = enrolled('liga', 4);
    expect(previewDraw(s, elosFor(4), PUBLISH).fixtures).toHaveLength(6);
    expect(s.fixtures).toHaveLength(0);
  });

  it('si se publica tarde, empieza el lunes siguiente', () => {
    const s = publishDraw(enrolled('liga', 4), elosFor(4), ADMIN, ctx(at('2027-01-13'))).state;
    expect(s.competition.startsOn).toBe('2027-01-18');
    expect(s.fixtures[0].deadline).toBe('2027-01-24');
  });

  it('exige inscripción cerrada y 4 parejas', () => {
    expect(() => publishDraw(enrolled('liga', 3), {}, ADMIN, PUBLISH)).toThrow('Hacen falta al menos 4 parejas.');
    expect(() => publishDraw(enrolled('liga', 4), {}, ADMIN, ctx(at('2027-01-08', '23:00')))).toThrow();
  });

  it('avisa a cada jugadora de su rival con su límite', () => {
    const out = publishDraw(enrolled('liga', 4), elosFor(4), ADMIN, PUBLISH);
    expect(out.notices.every((n) => n.kind === 'cruces_publicados')).toBe(true);
    expect(out.notices.flatMap((n) => n.to)).toHaveLength(8);
  });
});
