/** Los temas que cada uno apaga no suenan ni van por correo, pero siguen en la campana. Igual en memoria y en Postgres. */
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Match, NoticeDraft } from '@/lib/domain/match';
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
const draft = (to: string, kind: string, text: string): NoticeDraft => ({ to, kind, text, href: '/app/partidos/1', mail: true, push: { text, starts: now } });

describe.each<[string, () => Store]>([
  ['en memoria', () => new MemoryStore(() => now)],
  ['en la base de datos', () => new PgStore(db, () => now)],
])('avisos apagados %s', (_, make) => {
  it('el correo de un tema apagado no sale, el de los demás sí, y todos quedan en la campana', async () => {
    const store = make();
    const ana = member();
    await store.insertMember(ana);
    await store.updateMember(ana.id, ['aprobado'], { quiet: ['mensajes'] });
    expect((await store.getMember(ana.id))?.quiet).toEqual(['mensajes']);
    await store.addNotice(draft(ana.id, 'chat', 'Mensaje'), false);
    await store.addNotice(draft(ana.id, 'cancelado', 'Cancelado'), false);
    expect((await store.claimMail(20)).map((m) => m.body)).toEqual(['Cancelado']);
    expect(await store.listNotices(ana.id, 10)).toHaveLength(2);
  });

  it('en el móvil tampoco suena, ni quita de la cola otro aviso del mismo partido', async () => {
    const store = make();
    const ana = member({ quiet: ['mensajes'] });
    await store.insertMember(ana);
    await store.saveDevice(ana.id, { endpoint: `https://web.push.apple.com/${ana.id}`, p256dh: 'p', auth: 'a' }, null);
    await store.addNotice(draft(ana.id, 'cancelado', 'Cancelado'), false);
    await store.addNotice(draft(ana.id, 'chat', 'Mensaje'), false);
    expect((await store.claimPush(now, 20)).map((p) => p.body)).toEqual(['Cancelado']);
  });

  it('al borrar la cuenta se olvida lo apagado', async () => {
    const store = make();
    const ana = member({ quiet: ['mensajes'] });
    await store.insertMember(ana);
    await store.forget(ana.id);
    expect((await store.getMember(ana.id))?.quiet).toBeUndefined();
  });

  it('sabe a quién se guarda plaza ese día y quién lo propuso, también en privados y cancelados', async () => {
    const store = make();
    const [ana, beto, cloe] = [member(), member(), member()];
    for (const m of [ana, beto, cloe]) await store.insertMember(m);
    const held = (memberId: string, patch = {}) => ({ memberId, since: now, until: now + 1000, ...patch });
    const base: Match = match([ana.id], {
      id: randomUUID(), code: randomUUID().slice(0, 16), day: '2031-03-04', visibility: 'privado', proposedBy: ana.id,
      waiting: [held(beto.id), held(cloe.id, { muted: true, by: ana.id }), held(ana.id, { until: null })],
    });
    await store.commit({ match: base, notices: [], levels: [], expected: null });
    expect([...await store.social.heldOn('2031-03-04')].toSorted()).toEqual([beto.id, cloe.id].toSorted());
    expect(await store.social.heldOn('2031-03-05')).toEqual([]);
    expect(await store.social.hopefulFor(beto.id)).toHaveLength(1);
    expect(await store.social.hopefulFor(cloe.id)).toEqual([]);

    await store.commit({ match: { ...base, status: 'cancelado', version: 2 }, notices: [], levels: [], expected: 1 });
    expect(await store.social.heldOn('2031-03-04')).toEqual([]);
    expect(await store.social.hasProposed(ana.id, '2031-03-04')).toBe(true);
    expect(await store.social.hasProposed(beto.id, '2031-03-04')).toBe(false);
    expect(await store.social.hasProposed(ana.id, '2031-03-05')).toBe(false);
  });
});
