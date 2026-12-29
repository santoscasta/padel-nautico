/** Torneos y liga contra un Postgres embebido con las migraciones de verdad. */
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, expect, it, vi } from 'vitest';
import { instant } from '@/lib/domain/time';
import type { CompetitionState } from '@/lib/domain/competition/types';
import * as admin from '@/lib/service/competition-admin';
import type { Deps } from '@/lib/service/deps';
import * as dates from '@/lib/service/fixtures';
import * as matches from '@/lib/service/matches';
import * as pairs from '@/lib/service/pairs';
import type { Db } from '../db';
import { PgStore } from '../pg-store';

const DIR = path.resolve('db/migrations');
const lite = new PGlite();
const db: Db = { query: (sql, params) => lite.query<Record<string, unknown>>(sql, params) };
let now = instant('2026-12-24', '10:00');
const store = new PgStore(db, () => now);
const deps: Deps = { store, now: () => now, adminEmails: ['admin@example.com'] };
const boss = randomUUID();
const people = Array.from({ length: 8 }, () => randomUUID());
let id = '';

const member = (memberId: string, email: string | null) => store.insertMember({
  id: memberId, status: 'aprobado', role: 'socio', firstName: 'Socia', lastName: 'Ejemplo', memberNumber: 'A-1', gender: 'nd', email, elo: 1200,
  rated: 9, played: 0, won: 0, mail: true, photo: null, reason: null, requestedAt: now, decidedAt: now,
});
const read = async (): Promise<CompetitionState> => {
  const s = await store.competitions.get(id);
  if (!s) throw new Error('no existe');
  return s;
};

beforeAll(async () => {
  for (const f of readdirSync(DIR).filter((x) => x.endsWith('.sql')).sort()) await lite.exec(readFileSync(path.join(DIR, f), 'utf8'));
  await member(boss, 'admin@example.com');
  for (const p of people) await member(p, null);
}, 30_000);

it('crea, lee y lista una competición; no la duplica', async () => {
  const s = await admin.createCompetition(deps, boss, {
    format: 'liga', name: 'Liga de prueba', kind: 'todos', closesOn: '2026-12-28', startsOn: '2027-01-04', roundWeeks: 1,
  });
  id = s.competition.id;
  expect(await store.competitions.get(id)).toEqual({ ...s, competition: { ...s.competition, version: 1 } });
  expect(await store.competitions.list(['inscripcion'], 9)).toHaveLength(1);
  expect(await store.competitions.list(['terminada'], 9)).toEqual([]);
  expect(await store.competitions.get('no-es-un-id')).toBeNull();
  expect(await store.competitions.save({ state: s, expected: null, notices: [] })).toBe(false);
});

it('si otro cambio se adelanta, no guarda ni la competición ni sus avisos', async () => {
  const s = await read();
  const notices = [{ to: people[0], kind: 'x', text: 'x', href: '/app', mail: false }];
  expect(await store.competitions.save({ state: s, expected: 1, notices })).toBe(true);
  expect(await store.competitions.save({ state: s, expected: 1, notices })).toBe(false);
  expect(await store.listNotices(people[0], 9)).toHaveLength(1);
  expect((await read()).competition.version).toBe(2);
});

it('encuentra los plazos vencidos y juega una liga entera de punta a punta', async () => {
  for (let i = 0; i < 8; i += 2) {
    const code = (await pairs.inviteByLink(deps, people[i], id)).pairs.at(-1)?.inviteCode ?? '';
    await pairs.joinByLink(deps, people[i + 1], id, code);
  }
  now = instant('2026-12-29', '09:00');
  expect(await store.competitions.listDue(now, 9)).toEqual([id]);
  await matches.settleDue(deps);
  expect(await store.competitions.listDue(now, 9)).toEqual([]);
  expect((await store.listNotices(boss, 9)).map((n) => n.kind)).toContain('inscripcion_cerrada');
  await admin.publish(deps, boss, id);
  expect((await read()).fixtures).toHaveLength(6);
});

it('repara lo que quedó a medias entre el partido y su cruce, una sola vez', async () => {
  now = instant('2027-01-04', '10:00');
  const s = await read();
  const f = s.fixtures[0];
  const four = [f.home, f.away].flatMap((p) => s.pairs.find((x) => x.id === p)?.players ?? []) as string[];
  const m = await dates.proposeDate(deps, four[0], id, f.id, { day: '2027-01-05', time: '19:30' });
  expect(await store.competitions.drifted(now + 1e9)).toEqual([]);

  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const save = vi.spyOn(store.competitions, 'save').mockRejectedValue(new Error('sin conexión'));
  await matches.changeTime(deps, four[0], m.id, '18:00');
  expect((await store.competitions.drifted(0)).map((x) => x.id)).toEqual([m.id]);
  save.mockRestore();
  await matches.settleDue(deps);
  expect((await read()).fixtures[0].matchAt).toBe(instant('2027-01-05', '18:00'));

  for (const p of four.slice(1)) await dates.acceptDate(deps, p, m.id);
  now = instant('2027-01-05', '20:00');
  await matches.proposeResult(deps, four[0], m.id, { a: [four[0], four[1]], b: [four[2], four[3]] }, [{ a: 6, b: 1 }, { a: 6, b: 1 }]);
  const again = vi.spyOn(store.competitions, 'save').mockRejectedValue(new Error('sin conexión'));
  await matches.answerResult(deps, four[2], m.id, 'confirmar');
  again.mockRestore();
  expect((await read()).fixtures[0].status).toBe('con_fecha');
  await matches.settleDue(deps);
  const done = await read();
  expect(done.fixtures[0]).toMatchObject({ status: 'jugado', result: { winner: f.home } });
  expect(await store.competitions.drifted(now)).toEqual([]);
  await matches.settleDue(deps);
  expect(await read()).toEqual(done);
  expect(await store.levelsOf(four[0], 9)).toHaveLength(1);
  log.mockRestore();
});

it('encuentra el partido que ningún cruce espera, si ya tiene un rato', async () => {
  const s = await read();
  const f = s.fixtures.find((x) => x.status === 'sin_fecha');
  const actor = s.pairs.find((p) => p.id === f?.home)?.players[0] ?? '';
  const day = '2027-01-08';
  const m = await matches.createMatch(deps, actor, { day, time: '19:30', visibility: 'privado', range: 'cualquiera', kind: 'todos', court: null },
    { competitionId: id, fixtureId: f?.id ?? '', title: 'x', decisive: false, teams: { a: [actor, people[1]], b: [people[2], people[3]] } });
  expect(await store.competitions.drifted(now)).toEqual([]);
  now += 5 * 60_000;
  expect((await store.competitions.drifted(now)).map((x) => x.id)).toEqual([m.id]);
  await matches.settleDue(deps);
  expect((await store.getMatch(m.id))?.status).toBe('cancelado');
});

it('no guarda nombres de personas', async () => {
  const { rows } = await lite.query<{ state: string }>('select state::text as state from club_competitions');
  expect(rows[0].state).not.toMatch(/Socia|Ejemplo/);
});
