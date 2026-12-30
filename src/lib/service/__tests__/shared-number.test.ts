import { beforeEach, describe, expect, it } from 'vitest';
import { MemoryStore } from '@/lib/store/memory-store';
import type { Member } from '@/lib/store/types';
import type { Deps } from '../deps';
import { approve, comparisonOf, sharingNumber } from '../members';

const NOW = Date.parse('2026-12-30T10:00:00Z');
let store: MemoryStore;
let deps: Deps;

const person = (id: string, patch: Partial<Member> = {}): Member => ({
  id, status: 'pendiente', role: 'socio', firstName: id, lastName: 'Ejemplo', memberNumber: 'N-1', gender: 'nd',
  email: `${id}@example.com`, elo: null, rated: 0, played: 0, won: 0, mail: true, photo: null, reason: null,
  requestedAt: NOW, decidedAt: null, ...patch,
});
const statusOf = async (id: string) => (await store.getMember(id))?.status;

beforeEach(() => {
  store = new MemoryStore(() => NOW);
  deps = { store, now: () => NOW, adminEmails: [] };
});

describe('aprobar un alta con el número repetido', () => {
  it('sin coincidencias se aprueba de una vez, también sin número', async () => {
    await store.insertMember(person('nora'));
    await store.insertMember(person('sin', { memberNumber: null }));
    await store.insertMember(person('tampoco', { memberNumber: null }));
    await approve(deps, 'nora');
    await approve(deps, 'sin');
    expect([await statusOf('nora'), await statusOf('sin')]).toEqual(['aprobado', 'aprobado']);
  });

  it.each(['pendiente', 'aprobado', 'suspendido'] as const)('si coincide con alguien %s, no se aprueba sin revisarlo', async (status) => {
    await store.insertMember(person('nora'));
    await store.insertMember(person('otra', { status }));
    await expect(approve(deps, 'nora')).rejects.toThrow('El número N-1 también lo tiene otra persona. Revisa la coincidencia antes de aprobar.');
    expect(await statusOf('nora')).toBe('pendiente');
    expect(await store.listNotices('nora', 5)).toEqual([]);
  });

  it('tras revisarla se aprueba y la otra persona no cambia', async () => {
    await store.insertMember(person('nora'));
    await store.insertMember(person('otra'));
    await approve(deps, 'nora', 'N-1|otra:pendiente');
    expect(await statusOf('nora')).toBe('aprobado');
    expect(await store.getMember('otra')).toEqual(person('otra'));
  });

  it.each([
    ['aparece alguien más', async () => { await store.insertMember(person('tercera')); }],
    ['a la otra persona la acaban de aprobar', async () => { await store.updateMember('otra', ['pendiente'], { status: 'aprobado' }); }],
    ['la solicitud ha vuelto con otro número', async () => { await store.updateMember('nora', ['pendiente'], { memberNumber: 'N-2' }); }],
  ])('si mientras tanto %s, hay que volver a mirarla', async (_, change) => {
    await store.insertMember(person('nora'));
    await store.insertMember(person('otra'));
    const seen = comparisonOf('N-1', await sharingNumber(deps, person('nora')));
    await change();
    await expect(approve(deps, 'nora', seen)).rejects.toThrow('La coincidencia ha cambiado mientras la mirabas.');
    expect(await statusOf('nora')).toBe('pendiente');
  });

  it('una solicitud ya resuelta lo dice, aunque coincida', async () => {
    await store.insertMember(person('nora', { status: 'aprobado' }));
    await store.insertMember(person('otra'));
    await expect(approve(deps, 'nora')).rejects.toThrow('Otro administrador ya lo ha resuelto.');
  });
});

describe('con quién coincide un número', () => {
  it('solo cuenta el mismo número entero, no uno que lo contiene', async () => {
    await store.insertMember(person('nora'));
    await store.insertMember(person('parecida', { memberNumber: 'N-12' }));
    await store.insertMember(person('igual', { status: 'aprobado' }));
    expect((await sharingNumber(deps, person('nora'))).map((p) => p.id)).toEqual(['igual']);
  });
});
