import { expect, it } from 'vitest';
import type { Member } from '@/lib/store/types';
import { groupRequests, requestView } from '../admin-requests';

const person = (id: string, memberNumber: string | null, patch: Partial<Member> = {}): Member => ({
  id, status: 'pendiente', role: 'socio', firstName: id, lastName: 'Ejemplo', memberNumber, gender: 'nd', email: `${id}@example.com`,
  elo: null, rated: 0, played: 0, won: 0, mail: true, photo: null, reason: null, requestedAt: Date.parse('2026-12-30T10:00:00Z'), decidedAt: null, ...patch,
});

it('junta las solicitudes con el mismo número sin perder el orden', () => {
  const views = [person('Nora', 'N-1'), person('Marcos', null), person('Leo', 'N-2'), person('Eva', 'N-1'), person('Sara', null)]
    .map((m) => requestView(m, []));
  expect(groupRequests(views).map((g) => [g.number, g.requests.map((r) => r.id)])).toEqual([
    ['N-1', ['Nora', 'Eva']], [null, ['Marcos']], [null, ['Leo']], [null, ['Sara']],
  ]);
});

it('dice de cada persona quién es y que no va a cambiar', () => {
  const people = [person('Eva', 'N-1'), person('Ada', 'N-1', { status: 'aprobado' }), person('Olga', 'N-1', { status: 'suspendido' })];
  const { sharing, compared } = requestView(person('Nora', 'N-1'), people);
  expect(sharing.map((p) => p.state)).toEqual(['Otra solicitud pendiente', 'Socio aprobado', 'Socio con el acceso suspendido']);
  expect(sharing.map((p) => p.stays)).toEqual(['su solicitud seguirá pendiente', 'seguirá como socio aprobado', 'seguirá con el acceso suspendido']);
  expect(sharing[0]).toMatchObject({ name: 'Eva Ejemplo', email: 'Eva@example.com', date: 'miércoles 30, 11:00' });
  expect(compared).toBe('N-1|Ada:aprobado|Eva:pendiente|Olga:suspendido');
});
