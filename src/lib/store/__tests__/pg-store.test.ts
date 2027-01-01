/** El almacén real y las sesiones contra un Postgres embebido con las migraciones de verdad. */
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { closeSession, identityOf, openSession } from '@/lib/auth/sessions';
import { match } from '@/lib/domain/__tests__/helpers';
import type { Match } from '@/lib/domain/match';
import type { Db } from '../db';
import { PgStore } from '../pg-store';
import { DEFAULT_HOURS, type Member } from '../types';

const DIR = path.resolve('db/migrations');
const lite = new PGlite();
const db: Db = { query: (sql, params) => lite.query<Record<string, unknown>>(sql, params) };
const store = new PgStore(db);
const NOW = Date.parse('2026-12-24T10:00:00Z');

const member = (firstName: string, patch: Partial<Member> = {}): Member => ({
  id: randomUUID(), status: 'aprobado', role: 'socio', firstName, lastName: 'Núñez', memberNumber: 'A-1', gender: 'nd',
  email: `${firstName.toLowerCase()}@example.com`, elo: 1200.5, rated: 0, played: 0, won: 0, mail: true, photo: null, reason: null,
  requestedAt: NOW, decidedAt: NOW, ...patch,
});
const [ana, bea, cloe] = ['Ana', 'Bea', 'Cloe'].map((n) => member(n));
const make = (players: string[], patch: Partial<Match> = {}): Match =>
  match(players, { id: randomUUID(), code: randomUUID().replaceAll('-', '').slice(0, 16), ...patch });
const save = (m: Match) => store.commit({ match: m, expected: null, levels: [], notices: [] });

beforeAll(async () => {
  for (const f of readdirSync(DIR).filter((x) => x.endsWith('.sql')).sort()) await lite.exec(readFileSync(path.join(DIR, f), 'utf8'));
  for (const m of [ana, bea, cloe]) await store.insertMember(m);
}, 30_000);

describe('socios', () => {
  it('guarda, lee y busca sin tildes', async () => {
    expect(await store.getMember(ana.id)).toEqual(ana);
    expect(await store.insertMember(ana)).toBe(false);
    expect(await store.getMembers([ana.id, bea.id, ana.id])).toHaveLength(2);
    expect((await store.searchMembers('nunez bea')).map((m) => m.id)).toEqual([bea.id]);
    expect(await store.searchMembers('')).toHaveLength(3);
    expect(await store.membersByEmail(['cloe@example.com'])).toEqual([cloe]);
    expect(await store.membersByStatus('pendiente')).toEqual([]);
    expect(await store.numbersInUse(['A-1', 'Z'])).toEqual({ 'A-1': 3 });
    expect((await store.membersWithNumber('A-1')).length).toBe(3);
    expect(await store.membersWithNumber('A')).toEqual([]);
    expect([await store.getMembers([]), await store.membersByEmail([]), await store.levelsIn([])]).toEqual([[], [], []]);
  });

  it('guarda cuándo se aceptó la privacidad; en las altas antiguas no consta', async () => {
    const eva = member('Eva', { privacyAt: NOW });
    await store.insertMember(eva);
    expect((await store.getMember(eva.id))?.privacyAt).toBe(NOW);
    await store.updateMember(eva.id, ['aprobado'], { privacyAt: NOW + 1000 });
    expect((await store.getMember(eva.id))?.privacyAt).toBe(NOW + 1000);
    expect((await store.getMember(ana.id))?.privacyAt).toBeUndefined();
    await store.forget(eva.id);
    expect((await store.getMember(eva.id))?.privacyAt).toBeUndefined();
  });

  it('guarda los cargos, no acepta otros y los quita al borrar la cuenta', async () => {
    const eva = member('Eva', { memberNumber: 'E-1' });
    await store.insertMember(eva);
    expect(await store.updateMember(eva.id, ['aprobado'], { role: 'gestor' })).toBe(true);
    expect(await store.updateMember(eva.id, ['aprobado'], { status: 'suspendido' }, 'socio')).toBe(false);
    expect((await store.membersWithRole()).map((m) => [m.id, m.role])).toEqual([[eva.id, 'gestor']]);
    await expect(store.updateMember(eva.id, ['aprobado'], { role: 'super' as never })).rejects.toThrow();
    await store.forget(eva.id);
    expect(await store.getMember(eva.id)).toMatchObject({ status: 'borrado', role: 'socio' });
    expect(await store.membersWithRole()).toEqual([]);
  });

  it('guarda a quien no da su número de socio y lo encuentra por el nombre', async () => {
    const sol = member('Sol', { memberNumber: null });
    await store.insertMember(sol);
    expect(await store.getMember(sol.id)).toMatchObject({ memberNumber: null });
    expect((await store.searchMembers('sol')).map((m) => m.id)).toEqual([sol.id]);
    await store.forget(sol.id);
  });

  it('solo cambia a quien sigue en el estado esperado', async () => {
    expect(await store.updateMember(bea.id, ['pendiente'], { gender: 'mujer' })).toBe(false);
    expect(await store.updateMember(bea.id, ['aprobado'], {})).toBe(false);
    expect(await store.updateMember(bea.id, ['aprobado'], { gender: 'mujer', decidedAt: NOW + 1000 })).toBe(true);
    expect(await store.setInitialElo(bea.id, 1300)).toBe(true);
    expect(await store.getMember(bea.id)).toMatchObject({ gender: 'mujer', decidedAt: NOW + 1000, elo: 1300 });
  });
});

describe('ajuste de nivel', () => {
  it('lo anota una sola vez, cierra el cuestionario y se borra con la cuenta', async () => {
    const eva = member('Eva');
    await store.insertMember(eva);
    const change = { memberId: eva.id, adminId: ana.id, before: 1200.5, after: 1400, reason: 'Juega mejor que su nivel.' };
    expect(await store.adjustElo(change)).toBe(true);
    expect(await store.adjustElo(change)).toBe(false);
    expect((await store.getMember(eva.id))?.elo).toBe(1400);
    expect(await store.levelsOf(eva.id, 5)).toMatchObject([
      { outcome: 'ajuste', matchId: null, before: 1200.5, after: 1400, reason: 'Juega mejor que su nivel.' },
    ]);
    expect(await store.setInitialElo(eva.id, 1000)).toBe(false);
    await store.forget(eva.id);
    expect(await store.levelsOf(eva.id, 5)).toEqual([]);
  });

  it('un ajuste anterior a que se guardara el motivo se lee sin él', async () => {
    const eva = member('Eva');
    await store.insertMember(eva);
    await db.query('insert into club_level_adjustments (member_id, admin_id, before, after) values ($1, $2, 1200, 1300)', [eva.id, ana.id]);
    expect(await store.levelsOf(eva.id, 5)).toMatchObject([{ outcome: 'ajuste', reason: null }]);
    await store.forget(eva.id);
  });
});

describe('partidos', () => {
  it('enseña los abiertos a todos y los privados solo a quien juega', async () => {
    const open = make([ana.id], { visibility: 'abierto' });
    const closed = make([bea.id], { visibility: 'privado', time: '18:00', court: { state: 'reservada', number: 3, holderId: bea.id } });
    expect([await save(open), await save(closed)]).toEqual(['ok', 'ok']);
    const seen = async (id: string) => (await store.listScheduled(open.day, open.day, id)).map((m) => m.id).sort();
    expect(await seen(cloe.id)).toEqual([open.id]);
    expect(await seen(bea.id)).toEqual([open.id, closed.id].sort());
    expect(await store.getMatch(closed.id)).toEqual(closed);
    expect(await store.getMatchByCode(open.code)).toEqual(open);
    expect([await store.getMatch(randomUUID()), await store.getMatch('abc'), await store.getMember('-'.repeat(36))]).toEqual([null, null, null]);
    expect((await store.listForMember(ana.id)).map((m) => m.id)).toEqual([open.id]);
    expect(await store.courtsTaken(open.day)).toEqual({ '18:00': [3] });
    expect(await store.listInReview()).toEqual([]);
    expect(await store.listDue(Date.parse('2100-01-01'), 10)).toHaveLength(2);
    expect(await store.levelsOf(ana.id, 5)).toEqual([]);
  });
});

describe('avisos, horas y fotos', () => {
  const notice = { to: cloe.id, kind: 'cuenta', text: 'Hola', href: '/app', mail: true };
  it('avisa, reparte los correos y marca como leído', async () => {
    await store.addNotice(notice, false);
    await store.addNotice({ ...notice, mail: false }, true);
    expect(await store.countUnread(cloe.id)).toBe(2);
    const [mail, ...rest] = await store.claimMail(10);
    expect([mail.email, rest.length]).toEqual(['cloe@example.com', 0]);
    expect(mail).toMatchObject({ kind: 'cuenta', body: 'Hola', firstName: (await store.getMember(cloe.id))?.firstName });
    await store.mailDone(mail.id, 'enviado');
    expect(await store.claimMail(10)).toEqual([]);
    const [first] = await store.listNotices(cloe.id, 5);
    await store.markRead(cloe.id, first.id);
    expect(await store.countUnread(cloe.id)).toBe(1);
    await store.markRead(bea.id, 'todos');
    expect(await store.countUnread(cloe.id)).toBe(1);
    await store.markRead(cloe.id, 'todos');
    expect(await store.countUnread(cloe.id)).toBe(0);
  });
  it('la migración del turno de las 21:00 respeta una lista cambiada a mano', async () => {
    const sql = readFileSync(path.join(DIR, '002_turno_21.sql'), 'utf8');
    const before = await store.getHours();
    await store.setHours(['09:00', '19:30']);
    await lite.exec(sql);
    expect(await store.getHours()).toEqual(['09:00', '19:30']);
    await store.setHours(before);
  });
  it('guarda las horas', async () => {
    expect(await store.getHours()).toEqual(DEFAULT_HOURS);
    expect(DEFAULT_HOURS.at(-1)).toBe('21:00');
    await store.setHours(['10:00']);
    expect(await store.getHours()).toEqual(['10:00']);
  });
  it('guarda, sustituye y borra la foto', async () => {
    await store.savePhoto(cloe.id, new Uint8Array([1, 2]));
    await store.savePhoto(cloe.id, new Uint8Array([3, 0, 255]));
    expect(await store.readPhoto(cloe.id)).toEqual(new Uint8Array([3, 0, 255]));
    await store.deletePhoto(cloe.id);
    expect(await store.readPhoto(cloe.id)).toBeNull();
  });
});

describe('sesiones', () => {
  const profile = { googleId: 'g-1', email: 'dora@example.com', name: 'Dora' };
  it('reconoce a la misma persona en cada entrada y cierra solo la sesión pedida', async () => {
    const [one, two] = [await openSession(db, profile), await openSession(db, profile)];
    const who = await identityOf(db, one);
    expect(who).toMatchObject({ email: 'dora@example.com', googleEmail: 'dora@example.com', name: 'Dora' });
    expect((await identityOf(db, two))?.id).toBe(who?.id);
    await closeSession(db, one);
    expect(await identityOf(db, one)).toBeNull();
    expect(await identityOf(db, two)).not.toBeNull();
    expect(await identityOf(db, 'inventada')).toBeNull();
    const { rows } = await db.query('select token_hash from club_sessions');
    expect(JSON.stringify(rows)).not.toContain(two);
  });
  it('al entrar con otro correo de Google, lo cambia también en su ficha', async () => {
    const eva = { googleId: 'g-eva', email: 'eva@example.com', name: 'Eva' };
    const { id } = (await identityOf(db, await openSession(db, eva)))!;
    await store.insertMember(member('Eva', { id }));
    await openSession(db, { ...eva, email: 'eva.nueva@example.com' });
    expect((await store.getMember(id))?.email).toBe('eva.nueva@example.com');
    await openSession(db, { ...eva, email: null });
    expect((await store.getMember(id))?.email).toBe('eva.nueva@example.com');
    await store.forget(id);
  });
  it('no acepta sesiones caducadas y las limpia', async () => {
    const token = await openSession(db, profile);
    await db.query(`update club_sessions set expires_at = now() - interval '1 minute'`);
    expect(await identityOf(db, token)).toBeNull();
    expect(await store.purge(Date.now())).toEqual([]);
    expect((await db.query('select 1 from club_sessions')).rows).toEqual([]);
  });
  it('olvida a los 90 días a quien entró y nunca pidió el alta', async () => {
    await db.query(`update club_accounts set created_at = now() - interval '91 days'`);
    await store.purge(Date.now());
    expect((await db.query('select 1 from club_accounts')).rows).toEqual([]);
  });
  it('al borrar la cuenta se pierde el acceso', async () => {
    const token = await openSession(db, profile);
    const { id } = (await identityOf(db, token))!;
    await store.insertMember(member('Dora', { id }));
    await store.savePhoto(id, new Uint8Array([1]));
    await store.forget(id);
    expect(await identityOf(db, token)).toBeNull();
    expect(await store.readPhoto(id)).toBeNull();
    expect(await store.getMember(id)).toMatchObject({ status: 'borrado', email: null, firstName: null });
  });
});

it('guarda un partido mixto y amistoso', async () => {
  const m = make([ana.id], { kind: 'mixto', friendly: true, day: '2027-01-20' });
  expect(await save(m)).toBe('ok');
  expect(await store.getMatch(m.id)).toMatchObject({ kind: 'mixto', friendly: true });
});
