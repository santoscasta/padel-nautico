/** Las colas de avisos contra un Postgres embebido: nada se queda a medias para siempre. */
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { match } from '@/lib/domain/__tests__/helpers';
import type { Db } from '../db';
import { MemoryStore } from '../memory-store';
import { PgStore } from '../pg-store';
import type { Member, Store } from '../types';

const DIR = path.resolve('db/migrations');
const lite = new PGlite();
const db: Db = { query: (sql, params) => lite.query<Record<string, unknown>>(sql, params) };
const NOW = Date.now();
const MINUTE = 60_000;
const store = new PgStore(db, () => NOW);
const ana = randomUUID();
const anaRow: Member = {
  id: ana, status: 'aprobado', role: 'socio', firstName: 'Ana', lastName: 'Núñez', memberNumber: null, gender: 'nd', email: 'ana@example.com',
  elo: 1200, rated: 0, played: 0, won: 0, mail: true, photo: null, reason: null, requestedAt: NOW, decidedAt: NOW,
};
const phone = { endpoint: 'https://web.push.apple.com/1', p256dh: 'p', auth: 'a' };
const draft = (text: string, push: string | null = null) => (
  { to: ana, kind: 'x', text, href: '/app', mail: true, push: push === null ? null : { text: push, starts: null } });
const bodies = async () => (await store.claimMail(20)).map((m) => m.body);
/** Hace como si hubiera pasado ese tiempo para la cola de correo. */
const pass = (minutes: number) => lite.query(`update club_notices set mail_at = mail_at - $1 * interval '1 minute'`, [minutes]);

beforeAll(async () => {
  for (const f of readdirSync(DIR).filter((x) => x.endsWith('.sql')).sort()) await lite.exec(readFileSync(path.join(DIR, f), 'utf8'));
  await store.insertMember(anaRow);
}, 30_000);
beforeEach(async () => { await lite.query('delete from club_notices'); });

describe('correo', () => {
  it('recupera el que se quedó enviando, pasado un cuarto de hora', async () => {
    await store.addNotice(draft('Uno'), true);
    expect(await bodies()).toEqual(['Uno']);
    await pass(14);
    expect(await bodies()).toEqual([]);
    await pass(1);
    expect(await bodies()).toEqual(['Uno']);
  });

  it('el que falla espera y deja pasar a los demás; el devuelto sin intentar sale enseguida', async () => {
    await store.addNotice(draft('Falla'), true);
    await store.addNotice(draft('Espera'), true);
    const [a, b] = await store.claimMail(20);
    await store.mailDone(a.id, 'pendiente');
    await store.releaseMail([b.id]);
    expect(await bodies()).toEqual([b.body]);
    await pass(10);
    expect(await bodies()).toEqual([a.body]);
  });

  it('ni reenvía lo enviado ni manda avisos de hace más de un día', async () => {
    await store.addNotice(draft('Hecho'), true);
    const [done] = await store.claimMail(20);
    await store.mailDone(done.id, 'enviado');
    await store.addNotice(draft('Viejo'), true);
    await lite.query(`update club_notices set created_at = now() - interval '25 hours' where text = 'Viejo'`);
    await pass(120);
    expect(await bodies()).toEqual([]);
  });
});

describe('móvil', () => {
  const claim = async (minutes: number) => (await store.claimPush(NOW + minutes * MINUTE, 20)).map((p) => p.body);
  /** Sin horas de silencio: a la hora de la prueba le tocaría o no según cuándo se ejecute. */
  const dueNow = (text: string) => lite.query('update club_notices set push_at = $1 where push_text = $2', [new Date(NOW).toISOString(), text]);
  beforeEach(async () => { await store.saveDevice(ana, phone, null); });

  it('recupera el que se quedó enviando', async () => {
    await store.addNotice(draft('Con nombre', 'Hola'), false);
    await dueNow('Hola');
    expect(await claim(0)).toEqual(['Hola']);
    expect(await claim(9)).toEqual([]);
    expect(await claim(10)).toEqual(['Hola']);
  });

  it('no recupera uno si ya hay otro más nuevo sobre lo mismo', async () => {
    await store.addNotice(draft('Con nombre', 'Viejo'), false);
    await dueNow('Viejo');
    expect(await claim(0)).toEqual(['Viejo']);
    await store.addNotice(draft('Con nombre', 'Nuevo'), false);
    await dueNow('Nuevo');
    expect(await claim(10)).toEqual(['Nuevo']);
  });
});

describe.each(['memoria', 'base de datos'])('avisos al móvil que dejan de valer mientras se envían (%s)', (where) => {
  // A mediodía no hay horas de silencio.
  let now = Date.parse(`${new Date().toISOString().slice(0, 10)}T11:00:00Z`);
  const noon = now;
  let club: Store;
  beforeEach(async () => {
    now = noon;
    club = where === 'memoria' ? new MemoryStore(() => now) : new PgStore(db, () => now);
    await club.insertMember(anaRow);
    await club.saveDevice(ana, phone, null);
  });
  const claim = () => club.claimPush(now, 20);
  const later = () => { now += 11 * MINUTE; };

  it('una plaza ofrecida no vuelve a sonar si el partido se cancela', async () => {
    const m = match([ana], { id: randomUUID(), code: randomUUID().replaceAll('-', '').slice(0, 16), day: '2027-06-01' });
    await club.commit({ match: m, expected: null, levels: [], notices: [] });
    await club.addNotice({ to: ana, kind: 'plaza_libre', text: 'x', mail: false, href: `/app/partidos/${m.id}`, push: { text: 'Hay plaza', starts: null } }, false);
    expect(await claim()).toHaveLength(1);
    expect(await club.commit({ match: { ...m, status: 'cancelado' }, expected: 1, levels: [], notices: [] })).toBe('ok');
    later();
    expect(await claim()).toEqual([]);
  });

  it('uno sustituido no revive aunque su envío falle después', async () => {
    await club.addNotice(draft('x', 'Viejo'), false);
    const [old] = await claim();
    await club.addNotice(draft('x', 'Nuevo'), false);
    await club.pushDone(old.id, 'pendiente');
    later();
    expect((await claim()).map((p) => p.body)).toEqual(['Nuevo']);
  });
});
