import { beforeEach, describe, expect, it } from 'vitest';
import { MemoryStore } from '@/lib/store/memory-store';
import type { Member } from '@/lib/store/types';
import { activeStaff, roleOf, staffFor, type Deps } from '../deps';
import * as members from '../members';

const NOW = Date.parse('2026-12-24T10:00:00Z');
let store: MemoryStore;
let deps: Deps;

const member = (id: string, patch: Partial<Member> = {}): Member => ({
  id, status: 'aprobado', role: 'socio', firstName: id.toUpperCase(), lastName: 'Ejemplo', memberNumber: id, gender: 'nd',
  email: `${id}@example.com`, elo: 1200, rated: 0, played: 0, won: 0, mail: true, photo: null, reason: null,
  requestedAt: NOW, decidedAt: NOW, ...patch,
});
const texts = async (id: string) => (await store.listNotices(id, 50)).map((n) => n.text);
const staff = async () => (await activeStaff(deps)).map((m) => m.id).sort();
const who = (id: string, email: string) => ({ id, email, googleEmail: email, name: null });
const form = { firstName: 'Nora', lastName: 'Prueba', memberNumber: 'AB-1', gender: 'mujer', adult: true, privacy: true };

beforeEach(async () => {
  store = new MemoryStore(() => NOW);
  deps = { store, now: () => NOW, adminEmails: ['super@example.com'] };
  for (const id of ['a', 'b', 'super']) await store.insertMember(member(id));
});

describe('nombrar cargos', () => {
  it('nombra, cambia y quita, y avisa a la persona cada vez', async () => {
    await members.setRole(deps, 'a', 'gestor');
    expect((await store.getMember('a'))?.role).toBe('gestor');
    await members.setRole(deps, 'a', 'admin');
    expect(await staff()).toEqual(['a', 'super']);
    await members.setRole(deps, 'a', 'socio');
    expect(await staff()).toEqual(['super']);
    expect(await texts('a')).toEqual([
      'Ya no tienes un cargo en Pádel Náutico. Sigues siendo socio como siempre.',
      'Ahora eres administrador de Pádel Náutico. Lo encontrarás en Administración.',
      'Ahora eres gestor de Pádel Náutico. Lo encontrarás en Administración.',
    ]);
  });

  it('no avisa si el cargo no cambia', async () => {
    await members.setRole(deps, 'a', 'socio');
    expect(await texts('a')).toEqual([]);
  });

  it('no toca al superadministrador ni a quien no está aprobado', async () => {
    await store.insertMember(member('p', { status: 'pendiente' }));
    await expect(members.setRole(deps, 'super', 'socio')).rejects.toThrow('superadministrador');
    await expect(members.setRole(deps, 'p', 'admin')).rejects.toThrow('socio aprobado');
    await expect(members.setRole(deps, 'nadie', 'admin')).rejects.toThrow('socio aprobado');
    expect((await store.getMember('p'))?.role).toBe('socio');
  });
});

describe('cargo efectivo', () => {
  it('el correo de la configuración manda, y sin alta aprobada no hay cargo', () => {
    expect(roleOf(deps, member('super'), 'super@example.com')).toBe('super');
    expect(roleOf(deps, member('a', { role: 'admin' }), 'a@example.com')).toBe('admin');
    expect(roleOf(deps, member('a', { role: 'admin', status: 'suspendido' }), 'a@example.com')).toBe('socio');
    expect(roleOf(deps, member('super', { status: 'suspendido' }), 'super@example.com')).toBe('socio');
    expect(roleOf(deps, member('super'), null)).toBe('socio');
    expect(roleOf(deps, null, 'super@example.com')).toBe('socio');
  });

  it('no repite a quien está en la configuración y además tiene cargo', async () => {
    await store.updateMember('super', ['aprobado'], { role: 'admin' });
    expect(await staff()).toEqual(['super']);
  });
});

describe('a quién le toca cada cosa', () => {
  it('lo que decide un administrador no le llega a un gestor', async () => {
    await members.setRole(deps, 'a', 'gestor');
    await members.setRole(deps, 'b', 'admin');
    const ids = async (permission: Parameters<typeof staffFor>[1]) => (await staffFor(deps, permission)).map((m) => m.id).sort();
    expect(await ids('altas')).toEqual(['a', 'b', 'super']);
    expect(await ids('resultados')).toEqual(['a', 'b', 'super']);
    expect(await ids('torneos')).toEqual(['b', 'super']);
    expect(await ids('socios')).toEqual(['b', 'super']);
    expect(await ids('cargos')).toEqual(['super']);
  });
});

describe('cargos y altas', () => {
  it('avisa de una solicitud a todo el equipo, y pedir el alta nunca da cargo', async () => {
    await members.setRole(deps, 'a', 'gestor');
    await members.requestAccess(deps, who('n', 'n@example.com'), { ...form, role: 'admin' });
    expect(await texts('a')).toContain('Hay una solicitud de alta por revisar.');
    expect(await texts('super')).toContain('Hay una solicitud de alta por revisar.');
    expect(await texts('b')).toEqual([]);
    expect((await store.getMember('n'))?.role).toBe('socio');
  });

  it('corregir datos no puede cambiar el cargo', async () => {
    await members.correctMember(deps, 'a', { firstName: 'Ana', lastName: 'Prueba', memberNumber: '1', role: 'admin' });
    expect(await store.getMember('a')).toMatchObject({ firstName: 'Ana', role: 'socio' });
  });

  it('no deja suspender a quien tiene cargo', async () => {
    await members.setRole(deps, 'a', 'gestor');
    await expect(members.suspend(deps, 'a', 'Incumple las normas')).rejects.toThrow('quitarle el cargo');
    await expect(members.suspend(deps, 'super', 'Incumple las normas')).rejects.toThrow('quitarle el cargo');
    await members.setRole(deps, 'a', 'socio');
    await members.suspend(deps, 'a', 'Incumple las normas');
    expect((await store.getMember('a'))?.status).toBe('suspendido');
  });

  it('si le nombran mientras otro le suspende, gana el nombramiento', async () => {
    const membersWithRole = store.membersWithRole.bind(store);
    store.membersWithRole = async () => {
      const before = await membersWithRole();
      await store.updateMember('a', ['aprobado'], { role: 'gestor' });
      return before;
    };
    await expect(members.suspend(deps, 'a', 'Incumple las normas')).rejects.toThrow('ya lo ha resuelto');
    expect(await store.getMember('a')).toMatchObject({ status: 'aprobado', role: 'gestor' });
  });

  it('borrar la cuenta borra el cargo', async () => {
    await members.setRole(deps, 'a', 'admin');
    await members.deleteAccount(deps, 'a', 'BORRAR');
    expect(await store.getMember('a')).toMatchObject({ status: 'borrado', role: 'socio' });
  });
});
