import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { TableView } from '@/lib/competitions/view';
import { Standings } from '../Standings';

const table: TableView = {
  name: 'Grupo A',
  rows: [{
    pair: { id: 'p1', names: ['Marta R.', 'Ana P.'], mine: false, retired: false },
    position: 1, played: 2, won: 2, drawn: 0, lost: 0, sets: '4-0', games: '25-16', points: 6, byDraw: false,
  }],
};

it('en el móvil, los sets y los juegos que deshacen empates salen bajo la pareja', () => {
  const html = renderToStaticMarkup(<Standings table={table} />);
  const line = html.match(/<span class="([^"]*md:hidden[^"]*)">(.*?)<\/span><\/th>/);
  expect(line?.[2].replace(/<[^>]+>/g, '')).toBe('Sets 4-0 · Juegos 25-16');
  // Con el texto grande tiene que poder partirse: si no, ensancha la tabla.
  expect(line?.[1]).not.toContain('whitespace-nowrap');
});
