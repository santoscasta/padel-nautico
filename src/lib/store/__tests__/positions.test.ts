/** Recolocar a quienes juegan, también ya empezado el partido. Igual en memoria y en Postgres. */
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { teamsFromSeats } from '@/lib/domain/match';
import { startOf } from '@/lib/domain/time';
import * as matches from '@/lib/service/matches';
import { match } from '@/lib/domain/__tests__/helpers';
import type { Db } from '../db';
import { MemoryStore } from '../memory-store';
import { PgStore } from '../pg-store';
import type { Member, Store } from '../types';

const now = Date.now();
const lite = new PGlite();
const db: Db = { query: (sql, params) => lite.query<Record<string, unknown>>(sql, params) };
beforeAll(async () => {
  const dir = path.resolve('db/migrations');
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) await lite.exec(readFileSync(path.join(dir, f), 'utf8'));
}, 30_000);

const member = (patch: Partial<Member> = {}): Member => ({
  id: randomUUID(), status: 'aprobado', role: 'socio', firstName: 'Ana', lastName: 'Ejemplo', memberNumber: null, gender: 'nd', email: 'ana@example.com',
  elo: 1200, rated: 0, played: 0, won: 0, mail: true, photo: null, reason: null, requestedAt: now, decidedAt: now, ...patch,
});

describe.each<[string, () => Store]>([
  ['en memoria', () => new MemoryStore(() => now)],
  ['en la base de datos', () => new PgStore(db, () => now)],
])('cambiar las posiciones %s', (_, make) => {
  it('se guardan antes y después de jugar, con las parejas del principio, y avisa a los demás', async () => {
    const store = make();
    const four = [member(), member(), member(), member()];
    for (const m of four) await store.insertMember(m);
    const [a, b, c, d] = four.map((m) => m.id);
    const game = match([a, b, c, d], { id: randomUUID(), code: randomUUID().slice(0, 16), day: '2031-03-04' });
    await store.commit({ match: game, notices: [], levels: [], expected: null });

    await matches.arrangeSeats({ store, now: () => startOf(game) - 1000, adminEmails: [] }, b, game.id, [a, c, b, d]);
    const before = await store.getMatch(game.id);
    expect(before && teamsFromSeats(before)).toEqual({ a: [a, c], b: [b, d] });
    expect(before?.formerTeams).toEqual([{ a: [a, b], b: [c, d] }]);
    expect((await store.listNotices(d, 5)).map((n) => n.kind)).toEqual(['posiciones']);
    expect((await store.listNotices(b, 5)).length).toBe(0);

    const later = { store, now: () => startOf(game) + 3_600_000, adminEmails: [] };
    await matches.arrangeSeats(later, a, game.id, [a, b, c, d]);
    const after = await store.getMatch(game.id);
    expect(after).toMatchObject({ status: 'por_resultado', formerTeams: [{ a: [a, b], b: [c, d] }, { a: [a, c], b: [b, d] }] });
    expect(after && teamsFromSeats(after)).toEqual({ a: [a, b], b: [c, d] });
    await expect(matches.arrangeSeats(later, randomUUID(), game.id, [a, c, b, d])).rejects.toThrow();
  });
});
