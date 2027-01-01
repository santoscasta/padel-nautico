import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { NewsButton, NewsList } from '../News';

const news = [
  { day: '2027-01-01', date: '1 de enero de 2027', title: 'Avisos más fiables', items: ['Uno.', 'Dos.'] },
  { day: '2026-12-31', date: '31 de diciembre de 2026', title: 'Mensajes', items: ['Tres.'] },
];

it('el botón se llama «Novedades», abre una ventana y empieza sin marca para no parpadear', () => {
  const html = renderToStaticMarkup(<NewsButton news={news} />);
  expect(html).toMatch(/<button[^>]*aria-haspopup="dialog"[^>]*aria-label="Novedades"/);
  expect(html).not.toContain('sin ver');
});

it('cada versión sale con su título, su fecha y sus cambios', () => {
  const html = renderToStaticMarkup(<NewsList news={news} />);
  expect(html.match(/<h3/g)).toHaveLength(2);
  expect(html).toContain('<time dateTime="2027-01-01"');
  expect(html.indexOf('Avisos más fiables')).toBeLessThan(html.indexOf('Mensajes'));
  expect(html.match(/<li/g)).toHaveLength(5);
});
