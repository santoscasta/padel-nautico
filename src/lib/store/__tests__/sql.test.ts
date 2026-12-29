/** Ejecuta las migraciones reales en un Postgres embebido y prueba la función de guardado. */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Match, NoticeDraft, Seat } from '@/lib/domain/match';
import type { LevelChange } from '@/lib/domain/rating';
import { match } from '@/lib/domain/__tests__/helpers';
import { commitPayload, matchFrom } from '../rows';

const DIR = path.resolve('db/migrations');

const db = new PGlite();
const ids = Array.from({ length: 5 }, () => randomUUID());
const [ana, bea, cloe, dani, eva] = ids;

const code = () => randomUUID().replaceAll('-', '').slice(0, 16);
const make = (players: string[], patch: Partial<Match> = {}): Match => match(players, { id: randomUUID(), code: code(), ...patch });

async function commit(m: Match, expected: number | null, levels: LevelChange[] = [], notices: NoticeDraft[] = []) {
  const { rows } = await db.query<{ r: string }>('select public.club_commit($1) r', [commitPayload({ match: m, expected, levels, notices }, Date.now())]);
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
  for (const f of readdirSync(DIR).filter((x) => x.endsWith('.sql')).sort()) await db.exec(readFileSync(path.join(DIR, f), 'utf8'));
  for (const id of ids) {
    await db.query(`insert into public.club_members (id, status, first_name, last_name, email, elo) values ($1, 'aprobado', 'Nombre', 'Apellido', 'x@example.com', 1200)`, [id]);
  }
}, 30_000);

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
