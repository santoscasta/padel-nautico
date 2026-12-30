/** Mensajes del partido contra un Postgres embebido con las migraciones de verdad. */
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, expect, it } from 'vitest';
import { at, match, SATURDAY } from '@/lib/domain/__tests__/helpers';
import { chatHref } from '@/lib/domain/chat';
import { instant } from '@/lib/domain/time';
import type { Db } from '../db';
import { PgStore } from '../pg-store';

const DIR = path.resolve('db/migrations');
const lite = new PGlite();
const db: Db = { query: (sql, params) => lite.query<Record<string, unknown>>(sql, params) };
const NOW = at('2026-12-24', '10:00');
const store = new PgStore(db, () => NOW);
const [ana, bea] = [randomUUID(), randomUUID()];
const saved = async (day = SATURDAY) => {
  const m = match([ana, bea], { id: randomUUID(), code: randomUUID().slice(0, 16), day });
  expect(await store.commit({ match: m, expected: null, levels: [], notices: [] })).toBe('ok');
  return m;
};

beforeAll(async () => {
  for (const f of readdirSync(DIR).filter((x) => x.endsWith('.sql')).sort()) await lite.exec(readFileSync(path.join(DIR, f), 'utf8'));
  for (const id of [ana, bea]) {
    await store.insertMember({
      id, status: 'aprobado', role: 'socio', firstName: 'Socia', lastName: 'Ejemplo', memberNumber: 'A-1', gender: 'nd', email: null, elo: 1200,
      rated: 0, played: 0, won: 0, mail: true, photo: null, reason: null, requestedAt: NOW, decidedAt: NOW,
    });
  }
}, 30_000);

it('devuelve los últimos, del más antiguo al más nuevo, y solo los de ese partido', async () => {
  const [m, other] = [await saved(), await saved('2026-12-27')];
  for (const [i, text] of ['uno', 'dos', "tres'; --"].entries()) await store.chat.post({ matchId: m.id, memberId: i % 2 ? bea : ana, text, at: NOW + i });
  await store.chat.post({ matchId: other.id, memberId: ana, text: 'otro', at: NOW });
  expect(await store.chat.messages(m.id, 2)).toMatchObject([
    { matchId: m.id, memberId: bea, text: 'dos', at: NOW + 1 }, { memberId: ana, text: "tres'; --", at: NOW + 2 },
  ]);
  await expect(store.chat.post({ matchId: m.id, memberId: ana, text: 'x'.repeat(501), at: NOW })).rejects.toThrow();
});

it('sabe quién tiene mensajes sin leer, y lo da por leído o lo retira', async () => {
  const m = await saved('2026-12-28');
  const add = (to: string) => store.addNotice({ to, kind: 'chat', text: 'x', mail: false, href: chatHref(m) }, false);
  await add(ana);
  await add(bea);
  await store.addNotice({ to: ana, kind: 'pista', text: 'y', mail: false, href: `/app/partidos/${m.id}` }, false);
  expect((await store.chat.unread(m.id)).map((u) => u.memberId).toSorted()).toEqual([ana, bea].toSorted());
  expect((await store.chat.unread(m.id))[0].since).toEqual(expect.any(Number));
  await store.chat.markRead(m.id, ana);
  await store.chat.dropUnread(m.id, [bea]);
  expect(await store.chat.unread(m.id)).toEqual([]);
  expect((await store.listNotices(bea, 20)).some((n) => n.href === chatHref(m))).toBe(false);
  expect((await store.listNotices(ana, 20)).find((n) => n.kind === 'pista')?.readAt).toBeNull();
});

it('se borran 30 días después del partido, y con la cuenta', async () => {
  const [old, recent] = [await saved('2026-12-29'), await saved('2026-12-30')];
  for (const m of [old, recent]) for (const memberId of [ana, bea]) await store.chat.post({ matchId: m.id, memberId, text: 'hola', at: NOW });
  await store.purge(instant('2027-01-29', '12:00'));
  expect([(await store.chat.messages(old.id, 9)).length, (await store.chat.messages(recent.id, 9)).length]).toEqual([0, 2]);
  await store.forget(ana);
  expect((await store.chat.messages(recent.id, 9)).map((x) => x.memberId)).toEqual([bea]);
  expect((await store.getMember(ana))?.status).toBe('borrado');
});
