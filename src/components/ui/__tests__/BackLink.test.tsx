import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { BackLink } from '../BackLink';

it('lleva a su destino y recorta los nombres largos en vez de partir la cabecera', () => {
  const html = renderToStaticMarkup(<BackLink href="/app/competiciones/1">Torneo de primavera de Pádel Náutico</BackLink>);
  expect(html).toMatch(/<a [^>]*href="\/app\/competiciones\/1"/);
  expect(html).toMatch(/class="volver /);
  expect(html).toMatch(/<span class="truncate">Torneo de primavera de Pádel Náutico<\/span>/);
});
