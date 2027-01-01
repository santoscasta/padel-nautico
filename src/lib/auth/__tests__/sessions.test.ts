/** La sesión dura mientras se use: caduca a los 90 días sin abrir la app. */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, expect, it } from 'vitest';
import type { Db } from '@/lib/store/db';
import { identityOf, openSession } from '../sessions';

const lite = new PGlite();
const db: Db = { query: (sql, params) => lite.query<Record<string, unknown>>(sql, params) };
const daysLeft = async () => Number((await lite.query<{ d: number }>(
  `select round(extract(epoch from expires_at - now()) / 86400) as d from club_sessions`)).rows[0].d);
const age = (days: number) => lite.query(`update club_sessions set expires_at = expires_at - make_interval(days => $1)`, [days]);

beforeAll(async () => {
  const dir = path.resolve('db/migrations');
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) await lite.exec(readFileSync(path.join(dir, f), 'utf8'));
}, 30_000);

it('se alarga al usarla, pero no en cada visita, y caducada no revive', async () => {
  const token = await openSession(db, { googleId: 'g1', email: 'ana@example.com', name: 'Ana' });
  expect(await daysLeft()).toBe(90);
  await age(10);
  expect(await identityOf(db, token)).toMatchObject({ email: 'ana@example.com' });
  expect(await daysLeft()).toBe(80);
  await age(25);
  await identityOf(db, token);
  expect(await daysLeft()).toBe(90);
  await age(91);
  expect(await identityOf(db, token)).toBeNull();
  expect(await daysLeft()).toBe(-1);
});
