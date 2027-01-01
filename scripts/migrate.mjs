/** Aplica las migraciones pendientes antes de arrancar. Si dos servidores arrancan a la vez, el segundo espera. */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { backup, dropExpired, forgetDeleted } from './backup.mjs';

const DIR = path.resolve('db/migrations');
const LOCK = 4_812_026;
const TRIES = 10;
const WAIT_MS = 2000;
const CONNECT_MS = 5000;
const log = (text) => process.stdout.write(`[migraciones] ${text}\n`);

/** La red interna de Railway puede tardar unos segundos en estar lista. */
async function connect(tries = TRIES) {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: CONNECT_MS });
  try {
    await client.connect();
    return client;
  } catch (error) {
    if (tries <= 1) throw error;
    await new Promise((done) => setTimeout(done, WAIT_MS));
    return connect(tries - 1);
  }
}

async function migrate(client) {
  await client.query('select pg_advisory_lock($1)', [LOCK]);
  await client.query('create table if not exists public.club_migrations (name text primary key, applied_at timestamptz not null default now())');
  const { rows } = await client.query('select name from public.club_migrations');
  const done = new Set(rows.map((r) => r.name));
  const pending = readdirSync(DIR).filter((f) => f.endsWith('.sql') && !done.has(f)).sort();
  for (const name of await dropExpired(client, Date.now())) log(`copia caducada borrada: ${name}`);
  if (pending.length > 0 && done.size > 0) {
    await client.query('begin');
    const copy = await backup(client, Date.now());
    await client.query('commit');
    log(`copia ${copy.schema}: ${copy.tables} tablas, ${copy.rows} filas`);
  }
  for (const name of pending) {
    await client.query('begin');
    await client.query(readFileSync(path.join(DIR, name), 'utf8'));
    await client.query('insert into public.club_migrations (name) values ($1)', [name]);
    await client.query('commit');
    log(`aplicada ${name}`);
  }
  if (pending.length > 0) await forgetDeleted(client);
}

if (!process.env.DATABASE_URL) {
  log('sin base de datos: la app arranca con la entrada cerrada');
} else {
  const client = await connect();
  try {
    await migrate(client);
  } finally {
    await client.end();
  }
}
