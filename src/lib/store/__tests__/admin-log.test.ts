/** El historial de administración: igual en memoria y en la base de datos, y cómo se lee. */
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { adminLogView } from '@/lib/view/admin-log';
import type { Db } from '../db';
import { MemoryStore } from '../memory-store';
import { PgStore } from '../pg-store';
import type { Member, Store } from '../types';

const START = Date.parse('2026-12-24T10:00:00Z');
const DAY = 86_400_000;
const [jefa, ana, bea] = [randomUUID(), randomUUID(), randomUUID()];
const member = (id: string, firstName: string): Member => ({
  id, status: 'aprobado', role: 'socio', firstName, lastName: 'Ejemplo', memberNumber: null, gender: 'nd', email: `${firstName}@example.com`,
  elo: null, rated: 0, played: 0, won: 0, mail: true, photo: null, reason: null, requestedAt: START, decidedAt: START,
});

async function check(store: Store, goTo: (ms: number) => void) {
  goTo(START);
  for (const [id, name] of [[jefa, 'Jefa'], [ana, 'Ana'], [bea, 'Bea']]) await store.insertMember(member(id, name));
  await store.logAdmin({ adminId: jefa, action: 'horas_guardadas', memberId: null, detail: '09:00, 10:30' });
  goTo(START + DAY);
  await store.logAdmin({ adminId: jefa, action: 'suspendido', memberId: ana, detail: 'Motivo: prueba.' });
  await store.logAdmin({ adminId: jefa, action: 'alta_aprobada', memberId: bea, detail: null });

  expect(await store.adminLog(2)).toEqual([
    { adminId: jefa, action: 'alta_aprobada', memberId: bea, detail: null, createdAt: START + DAY },
    { adminId: jefa, action: 'suspendido', memberId: ana, detail: 'Motivo: prueba.', createdAt: START + DAY },
  ]);
  expect(await adminLogView(store)).toEqual([
    { key: '0', when: 'viernes 25 de diciembre de 2026, 11:00', who: 'Jefa Ejemplo', what: 'Alta aprobada', whom: 'Bea Ejemplo', detail: null },
    { key: '1', when: 'viernes 25 de diciembre de 2026, 11:00', who: 'Jefa Ejemplo', what: 'Acceso suspendido', whom: 'Ana Ejemplo', detail: 'Motivo: prueba.' },
    { key: '2', when: 'jueves 24 de diciembre de 2026, 11:00', who: 'Jefa Ejemplo', what: 'Horas de los turnos cambiadas', whom: null, detail: '09:00, 10:30' },
  ]);

  // Al borrar una cuenta desaparece lo que se anotó sobre ella; lo que hizo queda sin su nombre.
  await store.forget(ana);
  expect((await store.adminLog(10)).map((e) => e.memberId)).toEqual([bea, null]);
  await store.forget(jefa);
  expect((await adminLogView(store)).map((e) => e.who)).toEqual(['Socio dado de baja', 'Socio dado de baja']);

  await store.purge(START + 365 * DAY + 1);
  expect((await store.adminLog(10)).map((e) => e.action)).toEqual(['alta_aprobada']);
}

describe('historial de administración', () => {
  let now = START;
  const goTo = (ms: number) => { now = ms; };
  const lite = new PGlite();
  const db: Db = { query: (sql, params) => lite.query<Record<string, unknown>>(sql, params) };
  beforeAll(async () => {
    const dir = path.resolve('db/migrations');
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) await lite.exec(readFileSync(path.join(dir, f), 'utf8'));
  }, 30_000);

  it('en memoria', () => check(new MemoryStore(() => now), goTo));
  it('en la base de datos', () => check(new PgStore(db, () => now), goTo));
});
