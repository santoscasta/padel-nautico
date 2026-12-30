import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { EnrollSheet, Enroll } from '../Enroll';
import { Proposal } from '../MyPair';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/app/actions/competitions', () => ({}));

const VISIBLE = /Los socios verán vuestros nombres/g;
const base = { id: 'c', partners: [], hasSaved: false };
const sheet = (received: string | null) => renderToStaticMarkup(<EnrollSheet {...base} received={received} open onClose={() => {}} />);

it('sin propuestas, inscribirse es lo principal y la hoja avisa una vez de quién lo ve', () => {
  expect(renderToStaticMarkup(<Enroll {...base} needsLevel={false} received={null} />)).toMatch(/boton-principal[^>]*>Inscribirme con mi pareja/);
  expect(sheet(null).match(VISIBLE)).toHaveLength(1);
});

it('con una propuesta recibida, buscar otra pareja es secundario, explica qué pasa con ella y no repite el aviso', () => {
  const html = renderToStaticMarkup(<Enroll {...base} needsLevel={false} received="La propuesta se mantiene." />);
  expect(html).toContain('>Elegir otra pareja</button>');
  expect(html).not.toMatch(/boton-principal|Inscribirme/);
  expect(sheet('La propuesta se mantiene.')).toContain('La propuesta se mantiene.');
  expect(sheet('La propuesta se mantiene.')).not.toMatch(VISIBLE);
});

it('si no puede aceptar la propuesta, dice por qué y solo ofrece rechazarla', () => {
  const open = renderToStaticMarkup(<Proposal id="c" pairId="p" by="Ana P." blocked={null} />);
  expect(open).toContain('>Aceptar</button>');
  const blocked = renderToStaticMarkup(<Proposal id="c" pairId="p" by="Ana P." blocked="Cancela antes la tuya." />);
  expect(blocked).toContain('Cancela antes la tuya.');
  expect(blocked).not.toContain('>Aceptar</button>');
  expect(blocked).toContain('>No, gracias</button>');
});
