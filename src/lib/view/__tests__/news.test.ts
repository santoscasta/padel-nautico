import { expect, it } from 'vitest';
import { NEWS, newsFor, newsKey } from '../news';

const texts = (role: Parameters<typeof newsFor>[0]) => newsFor(role).flatMap((r) => r.items);

it('van de la más nueva a la más antigua, con un día válido y sin repetir', () => {
  const days = NEWS.map((r) => r.day);
  expect(days.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))).toBe(true);
  expect(days).toEqual([...new Set(days)].toSorted().reverse());
});

it('un socio no ve las novedades de administración, y quien administra sí', () => {
  expect(texts('socio').join()).not.toMatch(/Administración|Resumen|Historial/);
  expect(texts('admin').join()).toContain('Resumen');
  expect(texts('admin').join()).not.toContain('Historial');
  expect(texts('super').join()).toContain('Historial');
});

it('no deja versiones vacías para ningún cargo', () => {
  for (const role of ['socio', 'gestor', 'admin', 'super'] as const) {
    expect(newsFor(role).length).toBeGreaterThan(0);
    expect(newsFor(role).every((r) => r.items.length > 0)).toBe(true);
  }
});

it('escribe la fecha entera', () => {
  expect(newsFor('socio').at(-1)?.date).toBe('29 de diciembre de 2026');
});

it('la marca de leído cambia si hay una versión nueva o si crece la última', () => {
  const [last, ...rest] = newsFor('socio');
  const key = newsKey([last, ...rest]);
  expect(newsKey([{ ...last, day: '2030-01-01' }, last, ...rest])).not.toBe(key);
  expect(newsKey([{ ...last, items: [...last.items, 'Otra cosa.'] }, ...rest])).not.toBe(key);
  expect(newsKey([])).toBe('');
});
