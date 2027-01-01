/** Cuentas de Google y sesiones, guardadas en la base de datos. */
import { createHash, randomBytes } from 'node:crypto';
import type { Identity } from '@/lib/service/members';
import type { Db } from '@/lib/store/db';
import { SESSION_DAYS } from './session-days';

/** Se alarga al usarla, pero no en cada visita: solo cuando ya ha gastado un mes. */
const RENEW_BELOW_DAYS = 60;
export type GoogleProfile = Readonly<{ googleId: string; email: string | null; name: string | null }>;

export const hashToken = (token: string): Buffer => createHash('sha256').update(token).digest();

/** Crea la cuenta si es la primera vez y devuelve el identificador que irá en la cookie. */
export async function openSession(db: Db, { googleId, email, name }: GoogleProfile): Promise<string> {
  const { rows } = await db.query(
    `insert into club_accounts (google_id, email, name) values ($1, $2, $3)
     on conflict (google_id) do update set email = excluded.email, name = excluded.name returning id`, [googleId, email, name]);
  // La ficha lleva el mismo correo que la cuenta: con él se reconoce a los superadministradores y se mandan los avisos.
  await db.query(
    `update club_members set email = $2 where id = $1 and status <> 'borrado' and $2::text is not null and email is distinct from $2`,
    [rows[0].id, email]);
  const token = randomBytes(32).toString('base64url');
  await db.query(
    'insert into club_sessions (token_hash, account_id, expires_at) values ($1, $2, now() + make_interval(days => $3::int))',
    [hashToken(token), rows[0].id, SESSION_DAYS]);
  return token;
}

/** Si falla, la sesión sigue valiendo: no se deja fuera a nadie por no poder alargarla. */
async function renew(db: Db, token: string): Promise<void> {
  await db.query('update club_sessions set expires_at = now() + make_interval(days => $2::int) where token_hash = $1 and expires_at > now()',
    [hashToken(token), SESSION_DAYS]).catch((e: unknown) => console.error('[sesión]', e instanceof Error ? e.message : 'desconocido'));
}

export async function identityOf(db: Db, token: string): Promise<Identity | null> {
  const { rows: [row] } = await db.query(
    `select a.id, a.email, a.name, s.expires_at < now() + make_interval(days => $2::int) as aging from club_sessions s join club_accounts a on a.id = s.account_id
     where s.token_hash = $1 and s.expires_at > now()`, [hashToken(token), RENEW_BELOW_DAYS]);
  if (!row) return null;
  if (row.aging) await renew(db, token);
  const email = row.email ? String(row.email) : null;
  return { id: String(row.id), email, googleEmail: email, name: row.name ? String(row.name) : null };
}

export async function closeSession(db: Db, token: string): Promise<void> {
  await db.query('delete from club_sessions where token_hash = $1', [hashToken(token)]);
}
