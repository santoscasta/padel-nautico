import { describe, expect, it } from 'vitest';
import type { Gender, Slot, Waiter } from '../match';
import { editConditions, type Conditions } from '../conditions';
import { at, ctx, match, person, SATURDAY, TEAMS } from './helpers';

const NOW = at('2026-12-22', '12:00');
const people = (genders: Readonly<Record<string, Gender>>) => Object.entries(genders).map(([id, gender]) => ({ ...person(id), gender }));
const ABCD = ctx(NOW, people({ a: 'mujer', b: 'hombre', c: 'mujer', d: 'hombre', e: 'hombre', f: 'mujer' }));
const base: Conditions = { range: { min: 25, max: 35 }, kind: 'todos', friendly: false };
const seats = (m: { players: ReadonlyArray<Slot> }) => Object.fromEntries(m.players.map((p) => [p.memberId, p.seat]));
const waiter = (memberId: string, until: number | null = null): Waiter => ({ memberId, since: NOW, until });

describe('cambiar las condiciones de un partido creado', () => {
  it('nadie pierde su plaza aunque ya no encaje, y se avisa a los demás', () => {
    const before = match(['a', 'b', 'c']);
    const { match: m, notices } = editConditions(before, 'a', { range: { min: 50, max: 60 }, kind: 'femenino', friendly: true }, ABCD);
    expect(m.players).toEqual(before.players);
    expect(m).toMatchObject({ range: { min: 50, max: 60 }, kind: 'femenino', friendly: true });
    expect(notices.map((n) => n.to)).toEqual(['b', 'c']);
    expect(notices[0]).toMatchObject({ kind: 'condiciones', mail: false });
    expect(notices[0].text).toMatch(/Nivel 5,0–6,0, femenino y amistoso\. Conservas tu plaza\./);
    expect(notices[0].push?.text).toBeTruthy();
  });
  it('lo vuelve a proponer a quien busque partido si queda sitio', () => {
    expect(editConditions(match(['a', 'b']), 'a', { ...base, range: { min: 10, max: 70 } }, ABCD).match.announceAt).toBeGreaterThan(NOW);
    expect(editConditions(match(['a', 'b', 'c', 'd']), 'a', { ...base, range: { min: 10, max: 70 } }, ABCD).match.announceAt).toBeNull();
    expect(editConditions(match(['a', 'b']), 'a', { ...base, friendly: true }, ABCD).match.announceAt).toBeNull();
  });
  it('en uno privado solo cambia si cuenta para el nivel', () => {
    const before = match(['a', 'b'], { visibility: 'privado' });
    const { match: m } = editConditions(before, 'a', { range: { min: 50, max: 60 }, kind: 'femenino', friendly: true }, ABCD);
    expect(m).toEqual({ ...before, friendly: true });
  });
  it('sin cambios no avisa ni guarda nada', () => {
    const before = match(['a', 'b']);
    const out = editConditions(before, 'a', base, ABCD);
    expect(out.match).toBe(before);
    expect(out.notices).toEqual([]);
  });
  it('solo quien organiza, antes de empezar y fuera de los torneos', () => {
    const change = { ...base, friendly: true };
    expect(() => editConditions(match(['a', 'b']), 'b', change, ABCD)).toThrow('quien organiza');
    expect(() => editConditions(match(['a', 'b']), 'a', change, ctx(at(SATURDAY, '19:30')))).toThrow('ya no se puede cambiar');
    const fixture = { competitionId: 'x', fixtureId: 'y', title: 'Liga', decisive: false, teams: TEAMS };
    expect(() => editConditions(match(['a', 'b'], { fixture }), 'a', change, ABCD)).toThrow();
  });
});

describe('pasar a mixto', () => {
  const mixed = { ...base, kind: 'mixto' } as const;
  it('recoloca a cada uno dentro de su pareja, sin separarla', () => {
    const m = match([], { organizerId: 'a', players: [{ memberId: 'b', seat: 1, joinedAt: 1 }, { memberId: 'a', seat: 2, joinedAt: 2 }, { memberId: 'd', seat: 3, joinedAt: 3 }] });
    expect(seats(editConditions(m, 'a', mixed, ABCD).match)).toEqual({ a: 1, b: 2, d: 4 });
  });
  it('no deja si una pareja es de dos mujeres o dos hombres, o si falta el dato', () => {
    expect(() => editConditions(match(['a', 'c']), 'a', mixed, ABCD)).toThrow('cada pareja');
    expect(() => editConditions(match(['a', 'x']), 'a', mixed, ABCD)).toThrow('cada pareja');
  });
  it('apunta el género de quien espera, que decide qué plaza le vale', () => {
    const m = match(['a', 'b', 'c', 'd'], { waiting: [waiter('e')] });
    expect(editConditions(m, 'a', mixed, ABCD).match.waiting[0].gender).toBe('hombre');
  });
});

describe('lista de espera al cambiar quién juega', () => {
  it('avisa y saca a quien ya no puede entrar', () => {
    const m = match(['a', 'b', 'c', 'd'], { waiting: [waiter('e'), waiter('f')] });
    const out = editConditions(m, 'a', { ...base, kind: 'femenino' }, ABCD);
    expect(out.match.waiting.map((w) => w.memberId)).toEqual(['f']);
    expect(out.notices.find((n) => n.to === 'e')?.text).toMatch(/Ya no estás en la lista de espera/);
  });
  it('mantiene a quien espera aunque cambie el nivel', () => {
    const m = match(['a', 'b', 'c', 'd'], { waiting: [waiter('e')] });
    expect(editConditions(m, 'a', { ...base, range: { min: 50, max: 60 } }, ABCD).match.waiting).toHaveLength(1);
  });
  it('con una plaza guardada, no cambia quién juega hasta que contesten', () => {
    const m = match(['a', 'b', 'c'], { waiting: [waiter('e', NOW + 1000)] });
    expect(() => editConditions(m, 'a', { ...base, kind: 'femenino' }, ABCD)).toThrow('plaza guardada');
    expect(editConditions(m, 'a', { ...base, friendly: true }, ABCD).match.friendly).toBe(true);
  });
  it('al dejar de ser mixto, ofrece la plaza a quien esperaba por su género', () => {
    const m = match(['a', 'b', 'c'], { kind: 'mixto', waiting: [{ ...waiter('f'), gender: 'mujer' }] });
    expect(editConditions(m, 'a', base, ABCD).match.waiting[0].until).toBeGreaterThan(NOW);
  });
});
