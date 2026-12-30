import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { RequestCard } from '../RequestCard';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/app/actions/members', () => ({ approve: vi.fn(), reject: vi.fn() }));

const html = (number: string, repeated = false) => renderToStaticMarkup(
  <RequestCard request={{ id: 'n', name: 'Nora Ejemplo', number, email: 'nora@example.com', date: 'sábado 2, 10:00', repeated }} />,
);

it('enseña el número de socio y avisa si está repetido', () => {
  expect(html('A-1', true)).toMatch(/Socio.*A-1.*Número repetido/);
});

it('si no lo ha dado, lo dice en vez de dejar un hueco', () => {
  expect(html('')).toContain('Sin número de socio');
  expect(html('')).not.toContain('Número repetido');
});
