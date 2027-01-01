/** La migración 008 pone en la cola el correo de bienvenida de quien ya era socio antes de que existiera. */
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, expect, it } from 'vitest';
import type { Db } from '../db';
import { PgStore } from '../pg-store';
import type { Member } from '../types';

const DIR = path.resolve('db/migrations');
const WELCOME_ALL = '008_bienvenida_a_todos.sql';
const read = (name: string) => readFileSync(path.join(DIR, name), 'utf8');
const lite = new PGlite();
const db: Db = { query: (sql, params) => lite.query<Record<string, unknown>>(sql, params) };
const store = new PgStore(db);
const NOW = Date.now();

const member = (firstName: string, patch: Partial<Member> = {}): Member => ({
  id: randomUUID(), status: 'aprobado', role: 'socio', firstName, lastName: 'Ejemplo', memberNumber: null, gender: 'nd',
  email: `${firstName.toLowerCase()}@example.com`, elo: null, rated: 0, played: 0, won: 0, mail: true, photo: null, reason: null,
  requestedAt: NOW, decidedAt: NOW, ...patch,
});
const nueva = member('Nueva');
const recibido = member('Recibido');
const fallido = member('Fallido');
const others = [
  member('Pendiente', { status: 'pendiente' }), member('Rechazado', { status: 'rechazado' }),
  member('Suspendido', { status: 'suspendido' }), member('Apagado', { mail: false }), member('Sincorreo', { email: null }),
];
const filesWhere = (test: (name: string) => boolean) => readdirSync(DIR).filter((x) => x.endsWith('.sql') && test(x)).sort();
const welcome = (m: Member, state: string) => lite.query(
  `insert into club_notices (member_id, kind, text, href, mail_state) values ($1, 'bienvenida', 'Hola.', '/app', $2)`, [m.id, state]);

beforeAll(async () => {
  for (const f of filesWhere((x) => x < WELCOME_ALL)) await lite.exec(read(f));
  for (const m of [nueva, recibido, fallido, ...others]) await store.insertMember(m);
  await welcome(recibido, 'enviado');
  await welcome(fallido, 'fallido');
  await lite.exec(read(WELCOME_ALL));
  // El programa da por hecho que la base está al día.
  for (const f of filesWhere((x) => x > WELCOME_ALL)) await lite.exec(read(f));
}, 30_000);

it('escribe solo a socios aprobados, con correo activado y que no lo hayan recibido', async () => {
  // Repetirla no duplica a nadie: ya están en la cola.
  await lite.exec(read(WELCOME_ALL));
  const queue = await store.claimMail(20);
  expect(queue.map((m) => m.firstName).sort()).toEqual(['Fallido', 'Nueva']);
  expect(queue.every((m) => m.kind === 'bienvenida' && m.href === '/app')).toBe(true);
});

it('no deja avisos sin leer ni suena en el móvil', async () => {
  expect(await store.countUnread(nueva.id)).toBe(0);
  const { rows } = await lite.query(`select 1 from club_notices where push_state <> 'no'`);
  expect(rows).toEqual([]);
});
