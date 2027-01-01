/**
 * Copia de las tablas antes de cambiar la base. Vive en la misma base, en un esquema aparte, y caduca:
 * guarda datos de socios y no puede quedarse más de lo necesario.
 */
const PREFIX = 'respaldo_';
const KEEP_DAYS = 7;
const DAY_MS = 86_400_000;
const NAME = /^respaldo_(\d{13})$/;
const quoted = (name) => `"${name.replaceAll('"', '""')}"`;

/** Guarda un momento el correo de quien acaba de borrar su cuenta: no puede quedarse en una copia. */
const SKIPPED = 'club_farewells';

/** Copia las tablas de `public`. Se llama dentro de una transacción. Devuelve el esquema y las filas copiadas. */
export async function backup(client, now) {
  const schema = `${PREFIX}${now}`;
  const { rows } = await client.query(
    "select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' and table_name <> $1 order by 1", [SKIPPED]);
  await client.query(`create schema ${quoted(schema)}`);
  const counts = [];
  for (const { table_name: table } of rows) {
    const copy = `${quoted(schema)}.${quoted(table)}`;
    await client.query(`create table ${copy} as table public.${quoted(table)}`);
    const { rows: [{ copied, source }] } = await client.query(
      `select (select count(*)::int from ${copy}) as copied, (select count(*)::int from public.${quoted(table)}) as source`);
    if (copied !== source) throw new Error(`La copia de ${table} no está completa.`);
    counts.push(copied);
  }
  return { schema, tables: rows.length, rows: counts.reduce((sum, n) => sum + n, 0) };
}

/** Borra las copias caducadas. Solo toca esquemas con nombre de copia. */
export async function dropExpired(client, now) {
  const { rows } = await client.query("select nspname as name from pg_namespace where nspname like 'respaldo%'");
  const expired = rows.map((r) => r.name).filter((name) => {
    const at = NAME.exec(name)?.[1];
    return at !== undefined && now - Number(at) > KEEP_DAYS * DAY_MS;
  });
  for (const name of expired) await client.query(`drop schema if exists ${quoted(name)} cascade`);
  return expired;
}

/** Quien borró su cuenta mientras se hacía la copia pudo quedar dentro: se borra también de ahí. */
export async function forgetDeleted(client) {
  await client.query("select public.club_forget_copies(id) from public.club_members where status = 'borrado'");
}
