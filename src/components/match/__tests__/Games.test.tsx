import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { Games, gamesSaid } from '../Games';

const html = (value: number) => renderToStaticMarkup(<Games set={1} who="Tú y Ana P." value={value} onChange={() => {}} onStep={() => {}} />);

it('en los topes el botón se marca como no disponible sin soltar el foco', () => {
  expect(html(0)).toMatch(/<button[^>]*aria-disabled="true"[^>]*aria-label="Quitar un juego, set 1, Tú y Ana P\."/);
  expect(html(7)).toMatch(/<button[^>]*aria-disabled="true"[^>]*aria-label="Sumar un juego, set 1, Tú y Ana P\."/);
  expect(html(0) + html(7)).not.toMatch(/ disabled=/);
  expect(html(3)).not.toContain('aria-disabled=');
});

it('dice cuántos juegos lleva cada pareja', () => {
  expect(gamesSaid(2, 'Tú y Ana P.', 6)).toBe('Set 2, Tú y Ana P.: 6 juegos');
  expect(gamesSaid(1, 'Tú y Ana P.', 1)).toBe('Set 1, Tú y Ana P.: 1 juego');
});
