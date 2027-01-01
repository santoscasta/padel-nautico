import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { NewsButton, NewsList, Suggestions } from '../News';

const news = [
  { day: '2027-01-01', date: '1 de enero de 2027', title: 'Novedades a mano', items: ['Uno.', 'Dos.'], staff: ['Interno.'] },
  { day: '2026-12-31', date: '31 de diciembre de 2026', title: 'Mensajes', items: ['Tres.'], staff: [] },
];

it('el botón se llama «Novedades», abre una ventana y empieza sin marca para no parpadear', () => {
  const html = renderToStaticMarkup(<NewsButton news={news} mail={null} />);
  expect(html).toMatch(/<button[^>]*aria-haspopup="dialog"[^>]*aria-label="Novedades"/);
  expect(html).not.toContain('sin ver');
});

it('cada versión sale con su título, su fecha y sus cambios', () => {
  const html = renderToStaticMarkup(<NewsList news={news} />);
  expect(html.match(/<h3/g)).toHaveLength(2);
  expect(html).toContain('<time dateTime="2027-01-01"');
  expect(html.indexOf('Novedades a mano')).toBeLessThan(html.indexOf('Mensajes'));
  expect(html.match(/<li/g)).toHaveLength(6);
});

it('lo interno va después, con su propio rótulo, y solo donde lo hay', () => {
  const html = renderToStaticMarkup(<NewsList news={news} />);
  expect(html.match(/Solo para administración/g)).toHaveLength(1);
  expect(html.indexOf('Dos.')).toBeLessThan(html.indexOf('Solo para administración'));
  expect(html.indexOf('Solo para administración')).toBeLessThan(html.indexOf('Interno.'));
});

it('pide las sugerencias con un enlace que abre el correo', () => {
  const html = renderToStaticMarkup(<Suggestions mail="club@example.com" />);
  expect(html).toContain('¿Tienes sugerencias?');
  expect(html).toMatch(/href="mailto:club@example\.com\?subject=[^"]+"/);
});
