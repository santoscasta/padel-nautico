import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import type { RequestView, SharedPerson } from '@/lib/view/admin-requests';
import { Compared } from '../Compared';
import { RequestCard } from '../RequestCard';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/app/actions/members', () => ({ approve: vi.fn(), reject: vi.fn() }));

const eva: SharedPerson = {
  id: 'e', name: 'Eva Ejemplo', email: 'eva@example.com', date: 'viernes 1, 09:00', state: 'Otra solicitud pendiente', stays: 'su solicitud seguirá pendiente',
};
const request = (patch: Partial<RequestView> = {}): RequestView => ({
  id: 'n', name: 'Nora Ejemplo', number: 'A-1', email: 'nora@example.com', date: 'sábado 2, 10:00', sharing: [], compared: '', ...patch,
});
const html = (patch?: Partial<RequestView>) => renderToStaticMarkup(<RequestCard request={request(patch)} />);

it('sin coincidencias, se aprueba de un toque', () => {
  expect(html()).toMatch(/<button[^>]*>Aprobar<span[^>]*> a Nora Ejemplo<\/span><\/button>/);
  expect(html()).not.toContain('Revisar coincidencia');
});

it('si el número está repetido, dice con quién y pide revisarlo en vez de aprobar', () => {
  const shared = html({ sharing: [eva] });
  expect(shared).toContain('Número repetido');
  expect(shared).toContain('Lo tiene también Eva Ejemplo');
  expect(shared).toContain('Revisar coincidencia');
  expect(shared).not.toMatch(/<button[^>]*>Aprobar/);
});

it('si no lo ha dado, lo dice en vez de dejar un hueco', () => {
  expect(html({ number: '' })).toContain('Sin número de socio');
  expect(html({ number: '' })).not.toContain('Número repetido');
});

it('la comparación enseña a cada persona y qué le pasará', () => {
  const compared = renderToStaticMarkup(<Compared request={request({ sharing: [eva] })} />);
  for (const text of [
    'Nora Ejemplo', 'nora@example.com', 'sábado 2, 10:00', 'Eva Ejemplo', 'eva@example.com', 'viernes 1, 09:00', 'Otra solicitud pendiente',
    'su solicitud seguirá pendiente, con el mismo número',
  ]) expect(compared).toContain(text);
});
