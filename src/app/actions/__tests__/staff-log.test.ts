/** Lo que hace el equipo queda anotado con su nombre; lo que no llega a hacerse, no. */
import { beforeEach, expect, it, vi } from 'vitest';
import type { Role } from '@/lib/domain/roles';
import { MemoryStore } from '@/lib/store/memory-store';
import type { Member } from '@/lib/store/types';
import { approve, saveHours, setRole, suspend } from '../members';

const NOW = Date.parse('2026-12-30T10:00:00Z');
const ID = { jefa: '00000000-0000-4000-8000-000000000001', nora: '00000000-0000-4000-8000-000000000002' };
const world = vi.hoisted(() => ({ store: null as unknown, viewer: null as unknown }));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ refresh: vi.fn() }));
vi.mock('next/server', () => ({ after: vi.fn() }));
vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn(), redirect: vi.fn() }));
vi.mock('@/app/actions/session', () => ({ signOut: vi.fn() }));
vi.mock('@/lib/outbox', () => ({ sendQueued: vi.fn() }));
vi.mock('@/lib/security/rate-limit', () => ({ getRateLimiter: () => ({ check: async () => ({ ok: true }) }) }));
vi.mock('@/lib/session', () => ({ getViewer: async () => world.viewer, isActive: (v: unknown) => v !== null }));
vi.mock('@/lib/store', () => ({ getDeps: async () => ({ store: world.store, now: () => NOW, adminEmails: [] }) }));

const member = (id: string, status: Member['status']): Member => ({
  id, status, role: 'socio', firstName: 'Nora', lastName: 'Ejemplo', memberNumber: null, gender: 'nd', email: 'nora@example.com',
  elo: null, rated: 0, played: 0, won: 0, mail: true, photo: null, reason: null, requestedAt: NOW, decidedAt: null,
});
let store: MemoryStore;
const as = (role: Role) => { world.viewer = { identity: { id: ID.jefa }, member: member(ID.jefa, 'aprobado'), role }; };
const log = async () => (await store.adminLog(10)).map(({ adminId, action, memberId, detail }) => ({ adminId, action, memberId, detail }));

beforeEach(async () => {
  store = new MemoryStore(() => NOW);
  world.store = store;
  await store.insertMember(member(ID.jefa, 'aprobado'));
  await store.insertMember(member(ID.nora, 'pendiente'));
  as('super');
});

it('anota quién aprueba, suspende, da un cargo o cambia las horas, y no lo que se queda igual', async () => {
  expect(await approve(ID.nora)).toEqual({ ok: true, message: 'Alta aprobada.' });
  await setRole(ID.nora, 'gestor');
  await setRole(ID.nora, 'gestor');
  await setRole(ID.nora, 'socio');
  await suspend(ID.nora, 'Incumple las normas');
  await saveHours(['12:00', '09:00']);
  expect(await log()).toEqual([
    { adminId: ID.jefa, action: 'horas_guardadas', memberId: null, detail: '09:00, 12:00' },
    { adminId: ID.jefa, action: 'suspendido', memberId: ID.nora, detail: 'Motivo: Incumple las normas.' },
    { adminId: ID.jefa, action: 'cargo_cambiado', memberId: ID.nora, detail: 'Socio' },
    { adminId: ID.jefa, action: 'cargo_cambiado', memberId: ID.nora, detail: 'Gestor' },
    { adminId: ID.jefa, action: 'alta_aprobada', memberId: ID.nora, detail: null },
  ]);
});

it('no anota lo que se rechaza por las reglas ni lo que pide alguien sin permiso', async () => {
  expect(await suspend(ID.nora, 'no')).toMatchObject({ ok: false });
  as('socio');
  expect(await approve(ID.nora)).toMatchObject({ ok: false });
  expect(await log()).toEqual([]);
});

it('si no se puede anotar, lo hecho sigue hecho y queda el error en el servidor', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(store, 'logAdmin').mockRejectedValue(new Error('sin conexión'));
  expect(await approve(ID.nora)).toMatchObject({ ok: true });
  expect((await store.getMember(ID.nora))?.status).toBe('aprobado');
  expect(error).toHaveBeenCalledWith('[historial]', 'alta_aprobada', expect.any(Error));
});
