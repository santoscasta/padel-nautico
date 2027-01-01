/** Plazas, compañeros y ausencias contra un Postgres embebido con las migraciones de verdad. */
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, expect, it } from 'vitest';
import { at, match, SATURDAY } from '@/lib/domain/__tests__/helpers';
import type { Match } from '@/lib/domain/match';
import type { Db } from '../db';
import { PgStore } from '../pg-store';

const DIR = path.resolve('db/migrations');
const lite = new PGlite();
const db: Db = { query: (sql, params) => lite.query<Record<string, unknown>>(sql, params) };
const NOW = at('2026-12-24', '10:00');
const store = new PgStore(db, () => NOW);
const { social } = store;
const [ana, bea, cloe, dani] = Array.from({ length: 4 }, () => randomUUID());
const make = (players: string[], patch: Partial<Match> = {}): Match =>
  match(players, { id: randomUUID(), code: randomUUID().replaceAll('-', '').slice(0, 16), ...patch });
const save = (m: Match) => store.commit({ match: m, expected: null, levels: [], notices: [] });

beforeAll(async () => {
  for (const f of readdirSync(DIR).filter((x) => x.endsWith('.sql')).sort()) await lite.exec(readFileSync(path.join(DIR, f), 'utf8'));
  for (const id of [ana, bea, cloe, dani]) {
    await store.insertMember({
      id, status: 'aprobado', role: 'socio', firstName: 'Socia', lastName: 'Ejemplo', memberNumber: 'A-1', gender: 'nd', email: null, elo: 1200,
      rated: 0, played: 0, won: 0, mail: true, photo: null, reason: null, requestedAt: NOW, decidedAt: NOW,
    });
  }
}, 30_000);

it('guarda la espera y las invitaciones con el partido, y las encuentra', async () => {
  const m = make([ana], {
    waiting: [{ memberId: bea, since: NOW, until: NOW + 1 }], known: [ana], announceAt: NOW + 5,
    invites: [{ memberId: cloe, by: ana, at: NOW, answer: null, muted: false }, { memberId: dani, by: ana, at: NOW, answer: null, muted: true }],
  });
  expect(await save(m)).toBe('ok');
  expect(await store.getMatch(m.id)).toEqual(m);
  expect((await social.hopefulFor(bea)).map((x) => x.id)).toEqual([m.id]);
  expect((await social.hopefulFor(cloe)).map((x) => x.id)).toEqual([m.id]);
  expect(await social.hopefulFor(dani)).toEqual([]);
  expect([await social.invitesSince(ana, NOW), await social.invitesSince(ana, NOW + 1)]).toEqual([2, 0]);
  expect(await store.commit({ match: { ...m, waiting: [] }, expected: 1, levels: [], notices: [] })).toBe('ok');
  expect(await social.hopefulFor(bea)).toEqual([]);
});

it('admite una sola repetición viva', async () => {
  const source = make([ana, bea], { day: '2026-12-10', status: 'cerrado' });
  await save(source);
  const first = make([ana], { day: '2026-12-28', repeatOf: source.id });
  expect(await save(first)).toBe('ok');
  expect(await save(make([bea], { day: '2026-12-28', repeatOf: source.id }))).toBe('ya_repetido');
  expect((await social.repeatOf(source.id))?.id).toBe(first.id);
  await store.commit({ match: { ...first, status: 'cancelado' }, expected: 1, levels: [], notices: [] });
  expect(await social.repeatOf(source.id)).toBeNull();
  expect((await social.playedWith(ana, [bea, cloe]))).toEqual([bea]);
});

it('recuerda con quién se ha jugado, empezando por lo más reciente', async () => {
  await save(make([dani, bea], { day: '2026-12-08', status: 'cerrado' }));
  await save(make([dani, cloe], { day: '2026-12-09', status: 'sin_resultado' }));
  await save(make([dani, ana], { day: '2026-12-07', status: 'cancelado' }));
  await save(make([dani, ana], { day: '2027-01-02' }));
  expect(await social.partners(dani, 5)).toEqual([cloe, bea]);
  expect(await social.partners(dani, 1)).toEqual([cloe]);
});

it('busca a quien le viene bien y no juega ese día', async () => {
  for (const id of [ana, bea]) await social.setAvailability(id, { on: true, slots: ['5-noche'] });
  expect((await social.seekers('5-noche', SATURDAY, 0)).map((s) => [s.member.id, s.heard])).toEqual([[bea, 0]]);
  await store.addNotice({ to: bea, kind: 'avisame', text: 'x', href: '/app', mail: false, push: { text: 'x', starts: null } }, false);
  expect((await social.seekers('5-noche', SATURDAY, 0))[0].heard).toBe(1);
  await social.setAvailability(bea, { on: false, slots: [] });
  expect(await social.seekers('5-noche', SATURDAY, 0)).toEqual([]);
  expect(await social.getAvailability(cloe)).toEqual({ on: false, slots: [] });
});

it('guarda compañeros, silenciados y ausencias, y los borra con la cuenta', async () => {
  await social.addCompanions(ana, [bea, cloe]);
  await social.addCompanions(ana, [bea]);
  await social.removeCompanion(ana, bea);
  await social.setMute(cloe, ana, true);
  expect([await social.companions(ana), await social.mutedBy(ana, [bea, cloe]), await social.mutes(cloe)]).toEqual([[cloe], [cloe], [ana]]);
  const m = make([ana, bea, cloe, dani], { day: '2026-12-11', status: 'por_resultado' });
  await save(m);
  await social.reportAbsences(m.id, ana, [bea, dani], NOW);
  await social.reportAbsences(m.id, ana, [bea], NOW);
  await social.dismissAbsence(m.id, bea);
  await social.reportAbsences(m.id, cloe, [bea], NOW);
  expect(await social.absencesOf(0)).toEqual([ana, cloe].map((by) => expect.objectContaining({ memberId: bea, matchStart: NOW, by, dismissed: true })));
  expect(await social.absencesBy(cloe)).toHaveLength(1);
  const later = make([ana], { invites: [bea, cloe].map((memberId) => ({ memberId, by: ana, at: NOW, answer: null, muted: false })), known: [ana, cloe], day: '2026-12-30' });
  await save(later);
  await store.saveDevice(cloe, { endpoint: 'https://fcm.googleapis.com/cloe', p256dh: 'x', auth: 'x' }, null);
  await store.updateMember(cloe, ['aprobado'], { role: 'gestor' });
  await store.forget(cloe);
  expect(await store.getMember(cloe)).toMatchObject({ status: 'borrado', role: 'socio', email: null });
  expect((await db.query('select 1 from public.club_devices where member_id = $1', [cloe])).rows).toEqual([]);
  expect(await store.getMatch(later.id)).toMatchObject({ invites: [{ memberId: bea }], known: [ana], waiting: [], version: 2 });
  expect([await social.companions(ana), await social.mutes(cloe), await social.absencesBy(cloe)]).toEqual([[], [], []]);
  await store.purge(NOW + 181 * 86_400_000);
  expect(await social.absencesOf(0)).toEqual([]);
  expect((await store.getMatch(later.id))?.invites).toEqual([]);
});

it('un administrador descarta para siempre, y el aviso con el nombre se va con la cuenta', async () => {
  const m = make([ana, bea], { day: '2026-12-13', status: 'cerrado' });
  await save(m);
  await social.reportAbsences(m.id, ana, [bea], NOW);
  await social.dismissAbsence(m.id, bea);
  await social.reportAbsences(m.id, ana, [], NOW);
  await social.reportAbsences(m.id, ana, [bea], NOW);
  expect((await social.absencesOf(0, bea)).filter((a) => a.matchId === m.id).map((a) => a.dismissed)).toEqual([true]);
  await store.addNotice({ to: ana, kind: 'ausencias', text: 'x', href: `/app/admin?seccion=socios&ausencias=1&socio=${bea}`, mail: false, push: null }, false);
  await store.forget(bea);
  expect((await store.listNotices(ana, 50)).filter((n) => n.kind === 'ausencias')).toEqual([]);
});

it('al llenarse o cancelarse, lo pendiente del móvil no suena, y un fallo se reintenta más tarde', async () => {
  await store.saveDevice(dani, { endpoint: 'https://fcm.googleapis.com/dani', p256dh: 'x', auth: 'x' }, null);
  const m = make([ana], { day: '2026-12-31' });
  await save(m);
  const invite = { to: dani, kind: 'invitacion', text: 'x', href: `/app/partidos/${m.id}`, mail: false, push: { text: 'x', starts: null } };
  await store.addNotice(invite, false);
  const [first] = await store.claimPush(NOW + 1000, 20);
  await store.pushDone(first.id, 'pendiente');
  expect(await store.claimPush(NOW + 60_000, 20)).toEqual([]);
  expect(await store.claimPush(NOW + 11 * 60_000, 20)).toHaveLength(1);
  await store.addNotice(invite, false);
  expect(await store.commit({ match: { ...m, status: 'cancelado' }, expected: 1, levels: [], notices: [] })).toBe('ok');
  expect(await store.claimPush(NOW + 1000, 20)).toEqual([]);
});

it('guarda los días de «Quiero jugar», recuerda de cuáles se avisó y los borra al pasar o con la cuenta', async () => {
  const [one, two] = [{ day: '2027-01-05', band: 'noche' }, { day: '2027-01-06', band: 'manana' }] as const;
  await social.setWishes(ana, [two, one]);
  expect(await social.wishes(ana, '2027-01-01')).toEqual([one, two]);
  const found = (await social.seekers('1-noche', one.day, NOW)).filter((s) => s.wished);
  expect(found.map((s) => s.member.id)).toEqual([ana]);
  expect((await social.seekers('1-tarde', one.day, NOW)).filter((s) => s.wished)).toEqual([]);
  expect([await social.tellWish(ana, one), await social.tellWish(ana, one)]).toEqual([true, false]);
  await social.setWishes(ana, [one]);
  expect(await social.untoldWishes('2027-01-01')).toEqual([]);
  await social.setWishes(ana, [one, two]);
  expect(await social.untoldWishes('2027-01-01')).toEqual([{ memberId: ana, ...two }]);
  await store.purge(at('2027-01-06', '00:30'));
  expect(await social.wishes(ana, '2027-01-01')).toEqual([two]);
  await social.setWishes(dani, [two]);
  await store.forget(dani);
  expect(await social.wishes(dani, '2027-01-01')).toEqual([]);
});
