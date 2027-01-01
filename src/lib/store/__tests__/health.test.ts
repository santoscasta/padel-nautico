/** Lo que mira la vigilancia: cuándo terminó la última tarea y si hay correos atascados. Igual en memoria y en Postgres. */
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Db } from '../db';
import { MemoryStore } from '../memory-store';
import { PgStore } from '../pg-store';
import type { Member, Store } from '../types';

const HOUR = 3_600_000;
const now = Date.now();
const id = randomUUID();
const ana: Member = {
  id, status: 'aprobado', role: 'socio', firstName: 'Ana', lastName: 'Ejemplo', memberNumber: null, gender: 'nd', email: 'ana@example.com',
  elo: 1200, rated: 0, played: 0, won: 0, mail: true, photo: null, reason: null, requestedAt: now, decidedAt: now,
};
const lite = new PGlite();
const db: Db = { query: (sql, params) => lite.query<Record<string, unknown>>(sql, params) };
beforeAll(async () => {
  const dir = path.resolve('db/migrations');
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) await lite.exec(readFileSync(path.join(dir, f), 'utf8'));
}, 30_000);

describe.each<[string, () => Store]>([
  ['en memoria', () => new MemoryStore(() => now)],
  ['en la base de datos', () => new PgStore(db, () => now)],
])('salud %s', (_, make) => {
  it('recuerda la última tarea y cuenta los correos que llevan más de una hora en cola', async () => {
    const store = make();
    await store.insertMember(ana);
    expect(await store.health(now)).toEqual({ lastRun: null, stuckMail: 0 });
    await store.recordRun(now - HOUR);
    await store.recordRun(now);
    await store.addNotice({ to: id, kind: 'x', text: 'Hola', href: '/app', mail: true, push: null }, true);
    expect(await store.health(now + HOUR / 2)).toEqual({ lastRun: now, stuckMail: 0 });
    expect(await store.health(now + 2 * HOUR)).toEqual({ lastRun: now, stuckMail: 1 });
    // Pasado un día ya no se envía: no puede dar la alarma para siempre.
    expect((await store.health(now + 30 * HOUR)).stuckMail).toBe(0);
  });
});
