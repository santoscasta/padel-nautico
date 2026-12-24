/** Ejecuta las migraciones reales en un Postgres embebido y prueba la función de guardado. */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Match, NoticeDraft, Seat } from '@/lib/domain/match';
import type { LevelChange } from '@/lib/domain/rating';
import { match } from '@/lib/domain/__tests__/helpers';
import { commitPayload, matchFrom } from '../rows';

const DIR = path.resolve('supabase/migrations');
/** Lo mínimo de Supabase que usan las migraciones. */
const SUPABASE = `
  create role anon; create role authenticated; create role service_role bypassrls;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql as 'select null::uuid';
  create function auth.role() returns text language sql as $$ select 'authenticated' $$;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (bucket_id text, name text);
  create function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name, '/') $$;
`;

const db = new PGlite({ extensions: { pgcrypto } });
const ids = Array.from({ length: 5 }, () => randomUUID());
const [ana, bea, cloe, dani, eva] = ids;
let old: string;

const code = () => randomUUID().replaceAll('-', '').slice(0, 16);
const make = (players: string[], patch: Partial<Match> = {}): Match => match(players, { id: randomUUID(), code: code(), ...patch });

async function commit(m: Match, expected: number | null, levels: LevelChange[] = [], notices: NoticeDraft[] = []) {
  const { rows } = await db.query<{ r: string }>('select public.club_commit($1) r', [commitPayload({ match: m, expected, levels, notices })]);
  return rows[0].r;
}
async function load(id: string): Promise<Match> {
  const { rows } = await db.query<Record<string, unknown>>(
    `select m.*, m.day::text as day, (select jsonb_agg(p) from public.club_match_players p where p.match_id = m.id) as club_match_players
     from public.club_matches m where id = $1`, [id]);
  return matchFrom(rows[0]);
}
const member = async (id: string) =>
  (await db.query<Record<string, unknown>>('select * from public.club_members where id = $1', [id])).rows[0];

beforeAll(async () => {
  await db.exec(SUPABASE);
  const files = readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort();
  for (const f of files.filter((x) => !x.includes('pala'))) await db.exec(readFileSync(path.join(DIR, f), 'utf8'));
  // Una persona de la app anterior, con un torneo suyo.
  old = randomUUID();
  await db.query(`insert into auth.users (id, email) values ($1, 'antigua@example.com')`, [old]);
  await db.query(`insert into public.tournaments (owner_id, name, pairing_mode, size, playoff_cutoff) values ($1, 'Torneo', 'draw', 4, 0)`, [old]);
  for (const f of files.filter((x) => x.includes('pala'))) await db.exec(readFileSync(path.join(DIR, f), 'utf8'));
  for (const id of ids) {
    await db.query(`insert into public.club_members (id, status, first_name, last_name, email, elo) values ($1, 'aprobado', 'Nombre', 'Apellido', 'x@example.com', 1200)`, [id]);
  }
}, 30_000);

describe('migración', () => {
  it('conserva los torneos y deja borrar la cuenta de quien los organizó', async () => {
    await db.query('select public.club_forget($1)', [old]);
    await db.query('delete from auth.users where id = $1', [old]);
    expect((await db.query('select name from public.tournaments')).rows).toEqual([{ name: 'Torneo' }]);
    expect((await db.query('select display_name, email from public.profiles')).rows)
      .toEqual([{ display_name: 'Socio dado de baja', email: null }]);
  });

  it('no deja ninguna tabla ni función al alcance de las claves del navegador', async () => {
    const { rows } = await db.query<{ n: number }>(`
      select (select count(*) from pg_tables t, unnest(array['anon','authenticated']) r
              where schemaname = 'public' and has_table_privilege(r, format('public.%I', tablename), 'select,insert,update,delete'))::int
           + (select count(*) from pg_proc p, unnest(array['anon','authenticated']) r
              where pronamespace = 'public'::regnamespace and p.proname ~ '^(club_|increment_)' and has_function_privilege(r, p.oid, 'execute'))::int as n`);
    expect(rows[0].n).toBe(0);
    await db.exec('set role authenticated');
    await expect(db.query('select * from public.profiles')).rejects.toThrow(/permission denied/);
    await expect(db.query('select * from public.club_members')).rejects.toThrow(/permission denied/);
    await db.exec('set role service_role');
    expect((await db.query('select id from public.club_members')).rows).toHaveLength(5);
    await db.exec('reset role');
  });
});

describe('club_commit', () => {
  it('guarda y devuelve el partido igual', async () => {
    const m = make([ana, bea], { proposal: null });
    expect(await commit(m, null)).toBe('ok');
    expect(await load(m.id)).toEqual(m);
    const joined: Match = { ...m, players: [...m.players, { memberId: cloe, seat: 4 as Seat, joinedAt: m.createdAt }] };
    expect(await commit(joined, 1)).toBe('ok');
    expect(await load(m.id)).toEqual({ ...joined, version: 2 });
    expect(await commit(joined, 1)).toBe('conflicto');
    expect(await commit({ ...joined, status: 'cancelado' }, 2)).toBe('ok');
  });

  it('impide dos partidos por persona y día, salvo cancelados', async () => {
    const first = make([ana]);
    expect(await commit(first, null)).toBe('ok');
    const second = make([bea, ana]);
    expect(await commit(second, null)).toBe('dia_ocupado');
    expect((await db.query('select 1 from public.club_matches where id = $1', [second.id])).rows).toHaveLength(0);
    expect(await commit({ ...first, status: 'cancelado' }, 1)).toBe('ok');
    expect(await commit(second, null)).toBe('ok');
    await commit({ ...second, status: 'cancelado' }, 1);
  });

  it('impide apuntar la misma pista a la misma hora', async () => {
    const court = (holderId: string) => ({ state: 'reservada' as const, number: 2, holderId });
    const first = make([ana], { court: court(ana) });
    expect(await commit(first, null)).toBe('ok');
    expect(await commit(make([bea], { court: court(bea) }), null)).toBe('pista_ocupada');
    const later = make([bea], { court: court(bea), time: '18:00' });
    expect(await commit(later, null)).toBe('ok');
    await commit({ ...first, status: 'cancelado' }, 1);
    await commit({ ...later, status: 'cancelado' }, 1);
  });

  it('mueve los niveles una sola vez y lo deshace todo si alguno ya cambió', async () => {
    const m = make([ana, bea, cloe, dani], { status: 'propuesto' });
    await commit(m, null);
    const levels: LevelChange[] = [ana, bea, cloe, dani].map((memberId, i) => (
      { memberId, before: 1200, after: i < 2 ? 1216.1234 : 1183.8766, outcome: i < 2 ? 'gana' : 'pierde' }));
    const notice: NoticeDraft = { to: ana, kind: 'resultado', text: 'Hecho.', mail: true, href: '/app' };
    const stale = levels.map((l, i) => (i === 3 ? { ...l, before: 1199 } : l));
    expect(await commit({ ...m, status: 'cerrado' }, 1, stale, [notice])).toBe('conflicto');
    expect(await member(ana)).toMatchObject({ elo: '1200.0000', played: 0 });
    expect((await load(m.id)).status).toBe('propuesto');

    expect(await commit({ ...m, status: 'cerrado' }, 1, levels, [notice])).toBe('ok');
    expect(await commit({ ...m, status: 'cerrado' }, 1, levels, [notice])).toBe('conflicto');
    expect(await member(ana)).toMatchObject({ elo: '1216.1234', played: 1, rated: 1, won: 1 });
    expect(await member(dani)).toMatchObject({ elo: '1183.8766', played: 1, rated: 1, won: 0 });
  });

  it('entrega cada correo una vez', async () => {
    const claim = async () => (await db.query('select * from public.club_claim_mail(10)')).rows;
    expect(await claim()).toEqual([expect.objectContaining({ email: 'x@example.com', body: 'Hecho.', href: '/app' })]);
    expect(await claim()).toEqual([]);
  });

  it('borra los datos personales y conserva el partido', async () => {
    await db.query('select public.club_forget($1)', [ana]);
    expect(String((await member(ana)).search).trim()).toBe('');
    expect(await member(ana)).toMatchObject({ status: 'borrado', first_name: null, email: null, elo: null });
    const left = await db.query('select 1 from public.club_match_players where member_id = $1', [ana]);
    expect(left.rows.length).toBeGreaterThan(0);
  });

  it('caduca avisos y solicitudes rechazadas a los 90 días', async () => {
    await db.query(`update public.club_members set status = 'rechazado', decided_at = now() - interval '91 days' where id = $1`, [eva]);
    const { rows } = await db.query<{ club_purge: string }>('select public.club_purge(now())');
    expect(rows.map((r) => r.club_purge)).toEqual([eva]);
  });
});

describe('base de datos nueva', () => {
  it('se crea sin las tablas de la app anterior y borra una cuenta', async () => {
    const clean = new PGlite({ extensions: { pgcrypto } });
    await clean.exec(SUPABASE);
    const pala = readdirSync(DIR).find((f) => f.includes('pala')) as string;
    await clean.exec(readFileSync(path.join(DIR, pala), 'utf8'));
    await clean.query(`insert into public.club_members (id, status, first_name) values ($1, 'aprobado', 'Nombre')`, [ana]);
    await clean.query('select public.club_forget($1)', [ana]);
    expect((await clean.query('select status, first_name from public.club_members')).rows).toEqual([{ status: 'borrado', first_name: null }]);
    await clean.close();
  });
});
