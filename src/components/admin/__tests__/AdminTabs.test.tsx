import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { AdminTabs } from '../AdminTabs';

const tab = (id: string, name: string, count = 0) => ({ id, name, count });
const html = (tabs: ReturnType<typeof tab>[]) => renderToStaticMarkup(<AdminTabs selected="socios" tabs={tabs} />);

it('en el móvil, la sección actual y el total pendiente van en el resumen, y dentro están todas', () => {
  const out = html([tab('solicitudes', 'Solicitudes', 3), tab('resultados', 'Resultados', 1), tab('socios', 'Socios')]);
  const summary = out.match(/<summary.*?<\/summary>/)?.[0] ?? '';
  expect(summary).toContain('Socios');
  expect(summary).toContain('4 pendientes');
  const list = out.match(/<\/summary>.*?<\/details>/)?.[0] ?? '';
  expect(list.match(/href="\/app\/admin\?seccion=/g)).toHaveLength(3);
  expect(list).toMatch(/aria-current="page"[^>]*href="\/app\/admin\?seccion=socios"|href="\/app\/admin\?seccion=socios"[^>]*aria-current="page"|aria-current="page"/);
});

it('uno solo va en singular, y sin pendientes no se dice nada', () => {
  expect(html([tab('resultados', 'Resultados', 1), tab('socios', 'Socios')])).toContain('1 pendiente<');
  expect(html([tab('resultados', 'Resultados', 1), tab('socios', 'Socios')])).not.toContain('pendientes');
  expect(html([tab('socios', 'Socios')])).not.toContain('pendiente');
});
