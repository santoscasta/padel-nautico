/** Avisos en el móvil contra un Postgres embebido con las migraciones de verdad. */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { closeSession, hashToken, identityOf, openSession } from '@/lib/auth/sessions';
import type { Db } from '../db';
import { PgStore } from '../pg-store';

const DIR = path.resolve('db/migrations');
const lite = new PGlite();
const db: Db = { query: (sql, params) => lite.query<Record<string, unknown>>(sql, params) };
const NOW = Date.parse('2026-12-24T10:00:00Z');
const store = new PgStore(db, () => NOW);
const device = (n: number) => ({ endpoint: `https://web.push.apple.com/${n}`, p256dh: `p${n}`, auth: `a${n}` });
let ana = '';
let token = '';

beforeAll(async () => {
  for (const f of readdirSync(DIR).filter((x) => x.endsWith('.sql')).sort()) await lite.exec(readFileSync(path.join(DIR, f), 'utf8'));
  token = await openSession(db, { googleId: 'g-ana', email: 'ana@example.com', name: 'Ana' });
  ana = (await identityOf(db, token))?.id ?? '';
  await store.insertMember({
    id: ana, status: 'aprobado', role: 'socio', firstName: 'Ana', lastName: 'Núñez', memberNumber: 'A-1', gender: 'nd', email: 'ana@example.com',
    elo: 1200, rated: 0, played: 0, won: 0, mail: true, photo: null, reason: null, requestedAt: NOW, decidedAt: NOW,
  });
}, 30_000);

const queue = (at: string) => lite.query(
  `insert into club_notices (member_id, kind, text, href, push_text, push_state, push_at) values ($1, 'x', 'Con nombre', '/app', 'Hola', 'pendiente', $2)`, [ana, at]);

describe('cola de avisos al móvil', () => {
  it('entrega cada aviso una vez, a su hora y con sus dispositivos', async () => {
    await store.saveDevice(ana, device(1), null);
    await queue('2026-12-24T09:59:00Z');
    await queue('2026-12-24T11:00:00Z');
    await queue('2026-12-23T09:00:00Z');
    const [first, ...rest] = await store.claimPush(NOW, 20);
    expect(first).toMatchObject({ body: 'Hola', tag: '/app', devices: [device(1)] });
    expect(rest).toEqual([]);
    expect(await store.claimPush(NOW, 20)).toEqual([]);
    await store.pushDone(first.id, 'pendiente');
    expect(await store.claimPush(NOW, 20)).toEqual([]);
    expect(await store.claimPush(NOW + 10 * 60_000, 20)).toHaveLength(1);
  });
});

describe('correo de respaldo', () => {
  const draft = { to: '', kind: 'x', text: 'Ana', href: '/app/partidos/1', mail: true, push: { text: 'Primero', starts: null } };
  const sent = async () => (await store.claimMail(20)).length;
  it('no sale si hay avisos en un dispositivo, salvo los de cuenta; lo último sustituye a lo anterior', async () => {
    await store.addNotice({ ...draft, to: ana }, false);
    expect(await sent()).toBe(0);
    await store.addNotice({ ...draft, to: ana, push: { text: 'Segundo', starts: null } }, true);
    expect(await sent()).toBe(1);
    expect((await store.claimPush(NOW, 20)).map((p) => p.body)).toEqual(['Segundo']);
  });
});

describe('dispositivos y claves', () => {
  it('cerrar la sesión olvida ese dispositivo y no los demás', async () => {
    await store.saveDevice(ana, device(2), hashToken(token));
    expect(await store.hasDevice(ana, device(2).endpoint)).toBe(true);
    await closeSession(db, token);
    expect([await store.hasDevice(ana, device(2).endpoint), await store.hasDevice(ana, device(1).endpoint)]).toEqual([false, true]);
  });
  it('guarda cinco como mucho y solo su dueño los quita', async () => {
    for (const n of [3, 4, 5, 6, 7]) await store.saveDevice(ana, device(n), null);
    expect(await store.hasDevice(ana, device(1).endpoint)).toBe(false);
    await store.removeDevice(device(7).endpoint, '00000000-0000-4000-8000-000000000000');
    expect(await store.hasDevice(ana, device(7).endpoint)).toBe(true);
    await store.removeDevice(device(7).endpoint, ana);
    expect(await store.hasDevice(ana, device(7).endpoint)).toBe(false);
  });
  it('las primeras claves son las que valen', async () => {
    expect(await store.getVapid()).toBeNull();
    const first = { publicKey: 'uno', privateKey: 'uno' };
    expect(await store.initVapid(first)).toEqual(first);
    expect(await store.initVapid({ publicKey: 'dos', privateKey: 'dos' })).toEqual(first);
  });
});
