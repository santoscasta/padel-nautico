import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { MemoryStore } from '@/lib/store/memory-store';
import type { Member } from '@/lib/store/types';
import { Requests } from '../Requests';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/app/actions/members', () => ({ approve: vi.fn(), reject: vi.fn() }));

const person = (id: string, memberNumber: string | null, patch: Partial<Member> = {}): Member => ({
  id, status: 'pendiente', role: 'socio', firstName: id, lastName: 'Ejemplo', memberNumber, gender: 'nd', email: `${id}@example.com`,
  elo: null, rated: 0, played: 0, won: 0, mail: true, photo: null, reason: null, requestedAt: 0, decidedAt: null, ...patch,
});

it('agrupa las solicitudes que coinciden y avisa si el número ya es de un socio', async () => {
  const store = new MemoryStore(() => 0);
  const people = [
    person('Nora', 'N-1'), person('Eva', 'N-1'), person('Leo', 'N-2'), person('Marcos', null), person('Sara', 'N-3'), person('Ada', 'N-2', { status: 'aprobado' }),
  ];
  for (const p of people) await store.insertMember(p);
  const html = renderToStaticMarkup(await Requests({ store, requests: await store.membersByStatus('pendiente') }));
  expect(html).toMatch(/<h3[^>]*>2 solicitudes con el número <span[^>]*>N-1<\/span><\/h3>/);
  expect(html).toContain('Lo tiene también Eva Ejemplo (otra solicitud pendiente).');
  expect(html).toContain('Lo tiene también Ada Ejemplo (socio aprobado).');
  expect(html.match(/Revisar coincidencia/g)).toHaveLength(3);
  expect(html.match(/>Aprobar</g)).toHaveLength(2);
});
