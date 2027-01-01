/** La cola de correo: un fallo no se pierde ni frena a los demás. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryStore } from '@/lib/store/memory-store';
import type { Member } from '@/lib/store/types';
import type { Deps } from '../deps';
import { deliverMail } from '../mail';

const MINUTE = 60_000;
const START = Date.parse('2026-12-30T10:00:00Z');
let now = START;
let store: MemoryStore;
let deps: Deps;

const member = (id: string): Member => ({
  id, status: 'aprobado', role: 'socio', firstName: 'Nora', lastName: 'Ejemplo', memberNumber: null, gender: 'nd',
  email: `${id}@example.com`, elo: null, rated: 0, played: 0, won: 0, mail: true, photo: null, reason: null, requestedAt: START, decidedAt: START,
});
async function queue(...ids: string[]) {
  for (const id of ids) {
    await store.insertMember(member(id));
    await store.addNotice({ to: id, kind: 'x', text: 'Hola.', mail: true, href: '/app', push: null }, true);
  }
}
/** Vacía la cola con un proveedor que falla para algunas personas. Devuelve a quién se ha intentado escribir. */
async function run(failing: ReadonlyArray<string>): Promise<string[]> {
  const tried: string[] = [];
  const send = (async (_: unknown, init?: RequestInit) => {
    const id = String(JSON.parse(String(init?.body)).to[0]).split('@')[0];
    tried.push(id);
    return new Response('{}', { status: failing.includes(id) ? 503 : 200 });
  }) as typeof fetch;
  await deliverMail(deps, { key: 'k', from: 'a@example.com', origin: 'https://pala.example.com', send, pause: async () => undefined });
  return tried;
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  now = START;
  store = new MemoryStore(() => now);
  deps = { store, now: () => now, adminEmails: [] };
});

describe('cola de correo', () => {
  it('un correo que falla no frena a los que van detrás y se reintenta más tarde', async () => {
    await queue('mala', 'ana', 'bea');
    expect(await run(['mala'])).toEqual(['mala', 'ana', 'bea']);
    expect(await run([])).toEqual([]);
    now += 10 * MINUTE;
    expect(await run([])).toEqual(['mala']);
  });

  it('si el proveedor está caído deja de insistir, y los no intentados salen en la siguiente pasada', async () => {
    const all = ['a', 'b', 'c', 'd', 'e'];
    await queue(...all);
    expect(await run(all)).toEqual(['a', 'b', 'c']);
    expect(await run([])).toEqual(['d', 'e']);
    now += 10 * MINUTE;
    expect(await run([])).toEqual(['a', 'b', 'c']);
  });

  it('recupera un correo que se quedó a medias al reiniciarse el servidor', async () => {
    await queue('ana');
    expect(await store.claimMail(20)).toHaveLength(1);
    now += 14 * MINUTE;
    expect(await run([])).toEqual([]);
    now += MINUTE;
    expect(await run([])).toEqual(['ana']);
    now += 60 * MINUTE;
    expect(await run([])).toEqual([]);
  });
});
