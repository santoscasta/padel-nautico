import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import type { MemberView } from '@/lib/view/admin-members';
import { MemberFile } from '../MemberFile';
import { MemberSearch } from '../MemberSearch';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn() }) }));
vi.mock('@/app/actions/members', () => ({}));
vi.mock('@/app/actions/social', () => ({}));

const marta: MemberView = {
  id: 'm', status: 'aprobado', role: 'socio', name: 'Marta Robles', firstName: 'Marta', lastName: 'Robles', memberNumber: 'D-100', email: 'marta@example.com',
  level: '3,5', absences: [],
};
const absence = { matchId: 'x', date: 'Lunes 1, 18:00', said: 'Lo dice 1 de 3', by: 'Ana P.', confirmed: false, canDismiss: true };
const list = (members: MemberView[], text = '') => renderToStaticMarkup(
  <MemberSearch text={text} onlyAbsent={false} members={members} picked={null} meId="yo" canName />,
);
const file = (patch: Partial<MemberView> = {}, canName = true, isMe = false) => renderToStaticMarkup(
  <MemberFile member={{ ...marta, ...patch }} canName={canName} isMe={isMe} />,
);

it('la fila resume a la persona y lleva a su ficha, sin correo ni acciones', () => {
  const html = list([marta], 'mar');
  for (const text of ['Marta Robles', 'D-100', 'Nivel 3,5', 'Aprobado']) expect(html).toContain(text);
  expect(html).toMatch(/href="\/app\/admin\?seccion=socios&amp;q=mar&amp;socio=m"[^>]*>Gestionar<span[^>]*> a Marta Robles<\/span>/);
  for (const text of ['marta@example.com', 'Corregir datos', 'Suspender', 'ausencia ']) expect(html).not.toContain(text);
});

it('en la fila se ve si falta el número, el cargo y las ausencias', () => {
  const html = list([{ ...marta, memberNumber: '', role: 'gestor', absences: [absence, absence] }]);
  for (const text of ['Sin número', 'Gestor', '2 ausencias']) expect(html).toContain(text);
});

it('la ficha tiene el correo y las acciones que tocan', () => {
  const html = file();
  for (const text of ['marta@example.com', 'Corregir datos', 'Ajustar nivel', 'Dar un cargo', 'Suspender']) expect(html).toContain(text);
  expect(html).not.toContain('Volver a admitir');
});

it('solo quien puede nombrar ve el cargo, y a quien lo tiene no se le suspende', () => {
  expect(file({}, false)).not.toContain('Dar un cargo');
  expect(file({ role: 'gestor' })).toContain('Cambiar cargo');
  expect(file({ role: 'gestor' })).not.toContain('Suspender');
  expect(file({ role: 'super' })).not.toContain('Cambiar cargo');
});

it('nadie se ajusta su propio nivel, y a quien está suspendido se le puede readmitir', () => {
  expect(file({}, true, true)).not.toContain('Ajustar nivel');
  expect(file({ status: 'suspendido' })).toContain('Volver a admitir');
  expect(file({ status: 'suspendido' })).not.toContain('Ajustar nivel');
});
