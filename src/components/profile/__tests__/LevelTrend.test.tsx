import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { instant } from '@/lib/domain/time';
import type { LevelEntry } from '@/lib/store/types';
import { LevelTrend } from '../LevelTrend';

const at = (n: number) => instant(`2026-12-${String(20 - n).padStart(2, '0')}`, '20:00');
const won = (n: number): LevelEntry => ({ memberId: 'a', matchId: `m${n}`, before: 1200, after: 1210, outcome: 'gana', createdAt: at(n) });
const adjusted = (n: number, reason: string | null): LevelEntry =>
  ({ memberId: 'a', matchId: null, before: 1200, after: 1300, outcome: 'ajuste', createdAt: at(n), reason });
const html = (entries: ReadonlyArray<LevelEntry>) => renderToStaticMarkup(<LevelTrend entries={entries} />);
const eight = Array.from({ length: 8 }, (_, i) => won(i));

it('enseña cinco y deja desplegar los demás sin repetir ninguno', () => {
  const page = html(eight);
  expect(page).toContain('Ver los 8 cambios');
  expect(page.match(/href="\/app\/partidos\//g)).toHaveLength(8);
  expect(page.split('<details')[0].match(/href="\/app\/partidos\//g)).toHaveLength(5);
  expect(html(eight.slice(0, 5))).not.toContain('Ver los');
});

it('dice el periodo y los partidos vuelven al perfil', () => {
  expect(html(eight)).toContain('del 13 dic al 20 dic de 2026');
  expect(html(eight)).toContain('href="/app/partidos/m0?de=perfil"');
});

it('el motivo de un ajuste se abre desde su fila', () => {
  expect(html([adjusted(0, 'Juega mejor que su nivel.'), won(1)])).toMatch(/<details[^>]*>.*Ajuste de un administrador.*Motivo: Juega mejor que su nivel\./);
  expect(html([adjusted(0, null), won(1)])).toContain('El motivo te llegó en un aviso.');
});
