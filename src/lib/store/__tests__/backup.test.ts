import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { expect, it, vi } from 'vitest';
import { backup, dropExpired, forgetDeleted } from '../../../../scripts/backup.mjs';
import type { Db } from '../db';
import { PgStore } from '../pg-store';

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

async function clubWith(...ids: string[]) {
  const lite = new PGlite();
  for (const f of readdirSync(DIR).filter((x) => x.endsWith('.sql')).sort()) await lite.exec(readFileSync(path.join(DIR, f), 'utf8'));
  const db: Db = { query: (sql, params) => lite.query<Record<string, unknown>>(sql, params) };
  const store = new PgStore(db, () => NOW);
  for (const id of ids) {
    await lite.query('insert into club_accounts (id, google_id, email, name) values ($1, $2, $3, $4)', [id, `g-${id}`, `${id}@example.com`, 'Secreta Ejemplo']);
    await store.insertMember({
      id, status: 'aprobado', role: 'socio', firstName: 'Secreta', lastName: 'Ejemplo', memberNumber: 'S-1', gender: 'mujer', email: `${id}@example.com`,
      elo: 1200, rated: 0, played: 0, won: 0, mail: true, photo: null, reason: null, requestedAt: NOW, decidedAt: NOW,
    });
    await store.addNotice({ to: id, kind: 'x', text: 'Hola', mail: false, href: '/app', push: null }, false);
    await store.savePhoto(id, new Uint8Array([1]));
  }
  return { lite, db, store };
}

it('al borrar una cuenta, sus datos desaparecen también de las copias, y los de los demás no', async () => {
  const [ana, bea] = [randomUUID(), randomUUID()];
  const { lite, store } = await clubWith(ana, bea);
  await lite.query('insert into club_companions (member_id, other_id) values ($1, $2)', [bea, ana]);
  await store.addNotice({ to: bea, kind: 'ausencias', text: 'Secreta no vino', mail: false, href: `/app/admin?x=1&socio=${ana}`, push: null }, false);
  const { schema } = await backup(lite, NOW);
  await store.forget(ana);

  const rows = async (table: string, where: string) => (await lite.query<Record<string, unknown>>(`select * from "${schema}".${table} where ${where}`)).rows;
  const [gone] = await rows('club_members', `id = '${ana}'`);
  expect(gone).toMatchObject({ status: 'borrado', first_name: null, last_name: null, member_number: null, email: null, elo: null });
  expect(JSON.stringify(gone).toLowerCase()).not.toContain('secreta');
  expect(await rows('club_accounts', `id = '${ana}'`)).toEqual([]);
  expect(await rows('club_photos', `member_id = '${ana}'`)).toEqual([]);
  expect(await rows('club_companions', 'true')).toEqual([]);
  expect((await rows('club_notices', 'true')).map((n) => n.member_id)).toEqual([bea]);
  expect(await rows('club_members', `id = '${bea}'`)).toMatchObject([{ first_name: 'Secreta', status: 'aprobado' }]);
  expect(await rows('club_photos', `member_id = '${bea}'`)).toHaveLength(1);
});

it('la limpieza periódica borra las copias caducadas sin esperar a un reinicio', async () => {
  const { lite, store } = await clubWith();
  const { schema } = await backup(lite, NOW);
  const left = async () => (await lite.query('select 1 from pg_namespace where nspname = $1', [schema])).rows.length;
  await store.purge(NOW + 7 * DAY);
  expect(await left()).toBe(1);
  await store.purge(NOW + 7 * DAY + 1);
  expect(await left()).toBe(0);
});

it('quien borró su cuenta mientras se hacía la copia tampoco se queda en ella', async () => {
  const ana = randomUUID();
  const { lite, store } = await clubWith(ana);
  await store.forget(ana);
  const { schema } = await backup(lite, NOW);
  // Como si la copia hubiera leído la fila justo antes del borrado.
  await lite.query(`update "${schema}".club_members set status = 'aprobado', first_name = 'Secreta'`);
  await forgetDeleted(lite);
  expect((await lite.query(`select status, first_name from "${schema}".club_members`)).rows).toEqual([{ status: 'borrado', first_name: null }]);
});

it('una copia que no se deja borrar no impide borrar las cuentas caducadas', async () => {
  const eva = randomUUID();
  const { db, store } = await clubWith(eva);
  await store.updateMember(eva, ['aprobado'], { status: 'rechazado', decidedAt: NOW - 91 * DAY });
  const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const stuck: Db = { query: async (sql, params) => {
    if (sql.includes('pg_namespace')) throw new Error('bloqueada');
    return db.query(sql, params);
  } };
  expect(await new PgStore(stuck, () => NOW).purge(NOW)).toEqual([eva]);
  expect(error).toHaveBeenCalledWith('[copias]', 'bloqueada');
});

it('no copia el correo de quien acaba de borrar su cuenta', async () => {
  const { lite, store } = await clubWith();
  await store.farewells.add('ana@example.com');
  const { schema } = await backup(lite, NOW);
  const { rows } = await lite.query('select 1 from information_schema.tables where table_schema = $1 and table_name = $2', [schema, 'club_farewells']);
  expect(rows).toEqual([]);
});
