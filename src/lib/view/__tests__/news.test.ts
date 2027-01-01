import { expect, it } from 'vitest';
import { NEWS, newsFor, newsKey } from '../news';

type Who = Parameters<typeof newsFor>[0];
const forAll = (role: Who) => newsFor(role).flatMap((r) => r.items).join('\n');
const forStaff = (role: Who) => newsFor(role).flatMap((r) => r.staff).join('\n');

it('van de la más nueva a la más antigua, con un día válido y sin repetir', () => {
  const days = NEWS.map((r) => r.day);
  expect(days.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))).toBe(true);
  expect(days).toEqual([...new Set(days)].toSorted().reverse());
});

it('todos leen lo mismo en la parte de los socios, sin nada interno de la app', () => {
  for (const role of ['gestor', 'admin', 'super'] as const) expect(forAll(role)).toBe(forAll('socio'));
  expect(forAll('socio')).not.toMatch(/Administración|Resumen|Historial|por un corte|altas/);
});

it('lo interno va aparte y solo a quien administra', () => {
  expect(forStaff('socio')).toBe('');
  expect(forStaff('gestor')).toContain('altas');
  expect(forStaff('gestor')).not.toMatch(/Resumen|Historial|por un corte/);
  expect(forStaff('admin')).toMatch(/Resumen[^]*por un corte|por un corte[^]*Resumen/);
  expect(forStaff('admin')).not.toContain('Historial');
  expect(forStaff('super')).toContain('Historial');
});

it('no deja versiones vacías para ningún cargo', () => {
  for (const role of ['socio', 'gestor', 'admin', 'super'] as const) {
    expect(newsFor(role).length).toBeGreaterThan(0);
    expect(newsFor(role).every((r) => r.items.length + r.staff.length > 0)).toBe(true);
  }
});

it('escribe la fecha entera', () => {
  expect(newsFor('socio').at(-1)?.date).toBe('29 de diciembre de 2026');
});

it('la marca de leído cambia si hay una versión nueva o si crece cualquiera de las dos partes', () => {
  const [last, ...rest] = newsFor('admin');
  const key = newsKey([last, ...rest]);
  expect(newsKey([{ ...last, day: '2030-01-01' }, last, ...rest])).not.toBe(key);
  expect(newsKey([{ ...last, items: [...last.items, 'Otra cosa.'] }, ...rest])).not.toBe(key);
  expect(newsKey([{ ...last, staff: [...last.staff, 'Otra cosa.'] }, ...rest])).not.toBe(key);
  expect(newsKey([])).toBe('');
});
