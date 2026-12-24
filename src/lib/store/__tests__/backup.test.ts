import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { expect, it } from 'vitest';
import { backup, dropExpired } from '../../../../scripts/backup.mjs';

const DIR = path.resolve('db/migrations');
const NOW = 1_798_000_000_000;
const DAY = 86_400_000;

it('copia lo publicado antes de ampliarlo, conserva las filas y caduca a los 7 días', async () => {
  const db = new PGlite();
  const [first, ...later] = readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort();
  await db.exec(readFileSync(path.join(DIR, first), 'utf8'));
  const hours = async (schema: string) => (await db.query(`select * from "${schema}".club_settings order by key`)).rows;
  const before = await hours('public');

  const copy = await backup(db, NOW);
  expect(copy.schema).toBe(`respaldo_${NOW}`);
  expect(copy.tables).toBeGreaterThan(5);
  expect(copy.rows).toBeGreaterThanOrEqual(before.length);

  for (const f of later) await db.exec(readFileSync(path.join(DIR, f), 'utf8'));
  expect(await hours(copy.schema)).toEqual(before);

  await db.exec('create schema respaldo_a_mano');
  expect(await dropExpired(db, NOW + 7 * DAY)).toEqual([]);
  expect(await dropExpired(db, NOW + 7 * DAY + 1)).toEqual([copy.schema]);
  expect((await db.query("select 1 from pg_namespace where nspname = 'respaldo_a_mano'")).rows).toHaveLength(1);
});
