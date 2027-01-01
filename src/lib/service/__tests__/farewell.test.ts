/** La baja: un correo que pregunta el motivo y una respuesta sin nombre. Igual en memoria y en la base de datos. */
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Db } from '@/lib/store/db';
import { MemoryStore } from '@/lib/store/memory-store';
import { PgStore } from '@/lib/store/pg-store';
import type { Member, Store } from '@/lib/store/types';
import { leaveView } from '@/lib/view/leave';
import type { Deps } from '../deps';
import { answerFarewell } from '../farewell';
import { deliverMail } from '../mail';
import { deleteAccount } from '../members';

const DAY = 86_400_000;
// La cola de la base de datos usa su propio reloj, así que se parte de ahora.
const START = Date.now();
type Sent = Readonly<{ to: string[]; subject: string; text: string; html: string }>;

const lite = new PGlite();
const db: Db = { query: (sql, params) => lite.query<Record<string, unknown>>(sql, params) };
const empty = () => lite.exec('truncate club_farewells, club_leave_reasons');
beforeAll(async () => {
  const dir = path.resolve('db/migrations');
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) await lite.exec(readFileSync(path.join(dir, f), 'utf8'));
}, 30_000);

describe.each(['memoria', 'base de datos'])('preguntar por qué se va alguien (%s)', (where) => {
  let now = START;
  let store: Store;
  let deps: Deps;
  let id: string;

  const join = (patch: Partial<Member> = {}) => store.insertMember({
    id, status: 'aprobado', role: 'socio', firstName: 'Ana', lastName: 'Ejemplo', memberNumber: null, gender: 'nd', email: 'ana@example.com',
    elo: null, rated: 0, played: 0, won: 0, mail: true, photo: null, reason: null, requestedAt: START, decidedAt: START, ...patch,
  });
  async function deliver(status = 200): Promise<Sent[]> {
    const out: Sent[] = [];
    const send = (async (_: unknown, init?: RequestInit) => {
      out.push(JSON.parse(String(init?.body)));
      return new Response('{}', { status });
    }) as typeof fetch;
    await deliverMail(deps, { key: 'k', from: 'a@example.com', origin: 'https://pala.example.com', send, pause: async () => undefined });
    return out;
  }
  const linkIn = (mail: Sent): string => /\/baja\/([0-9a-f-]{36})/.exec(mail.text)?.[1] ?? '';
  async function leave(): Promise<string> {
    await join();
    await deleteAccount(deps, id, 'BORRAR');
    return linkIn((await deliver())[0]);
  }

  beforeEach(async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await empty();
    now = START;
    id = randomUUID();
    store = where === 'memoria' ? new MemoryStore(() => now) : new PgStore(db, () => now);
    deps = { store, now: () => now, adminEmails: [] };
  });

  it('manda un solo correo, con el enlace y sin hablar de un perfil que ya no existe', async () => {
    await join();
    await deleteAccount(deps, id, 'BORRAR');
    expect(await store.getMember(id)).toMatchObject({ status: 'borrado', email: null });
    const [mail, ...rest] = await deliver();
    expect(rest).toEqual([]);
    expect(mail).toMatchObject({ to: ['ana@example.com'], subject: 'Tu cuenta está borrada. ¿Nos dices por qué?' });
    expect(mail.html).toContain(`https://pala.example.com/baja/${linkIn(mail)}`);
    expect(mail.text + mail.html).not.toContain('en tu perfil');
    expect(await deliver()).toEqual([]);
  });

  it('no escribe a quien tenía los correos apagados ni a quien no era socio en activo', async () => {
    for (const patch of [{ mail: false }, { status: 'pendiente' as const }, { status: 'rechazado' as const }, { status: 'suspendido' as const }]) {
      id = randomUUID();
      await join(patch);
      await deleteAccount(deps, id, 'BORRAR');
    }
    expect(await deliver()).toEqual([]);
  });

  it('sin proveedor de correo no guarda la dirección de nadie', async () => {
    await join();
    await deleteAccount(deps, id, 'BORRAR', false);
    expect(await store.getMember(id)).toMatchObject({ status: 'borrado' });
    expect(await deliver()).toEqual([]);
  });

  it('el enlace caduca a los 30 días aunque no se haya hecho limpieza', async () => {
    const link = await leave();
    now += 31 * DAY;
    expect(await store.farewells.isOpen(link)).toBe(false);
    await expect(answerFarewell(deps, link, { reason: 'nivel', comment: '' })).rejects.toThrow('ya no vale');
  });

  it('si no se puede preparar el correo, la cuenta se borra igual', async () => {
    await join();
    vi.spyOn(store.farewells, 'add').mockRejectedValue(new Error('sin conexión'));
    await deleteAccount(deps, id, 'BORRAR');
    expect(await store.getMember(id)).toMatchObject({ status: 'borrado' });
  });

  it('el que falla por algo pasajero se reintenta más tarde', async () => {
    await join();
    await deleteAccount(deps, id, 'BORRAR');
    expect(await deliver(503)).toHaveLength(1);
    expect(await deliver()).toEqual([]);
    now += 11 * 60_000;
    await lite.exec(`update club_farewells set mail_at = mail_at - interval '11 minutes'`);
    expect(await deliver()).toHaveLength(1);
  });

  it('guarda la respuesta una sola vez y la enseña en el Resumen', async () => {
    const link = await leave();
    expect(await store.farewells.isOpen(link)).toBe(true);
    await answerFarewell(deps, link, { reason: 'pocos_partidos', comment: '  Solo puedo   los martes. ' });
    expect(await store.farewells.isOpen(link)).toBe(false);
    await expect(answerFarewell(deps, link, { reason: 'nivel', comment: '' })).rejects.toThrow('ya no vale');

    const view = await leaveView(store);
    expect(view.total).toBe(1);
    expect(view.bars).toEqual([{ label: 'No encontraba partidos a mi hora', count: 1, fraction: 1 }]);
    expect(view.comments).toMatchObject([{ reason: 'No encontraba partidos a mi hora', text: 'Solo puedo los martes.' }]);
  });

  it('pide un motivo de la lista y no gasta el enlace si falta', async () => {
    const link = await leave();
    await expect(answerFarewell(deps, link, { reason: null, comment: 'x' })).rejects.toThrow('Elige un motivo');
    await expect(answerFarewell(deps, link, { reason: 'nivel', comment: 'x'.repeat(501) })).rejects.toThrow('500');
    expect(await store.farewells.isOpen(link)).toBe(true);
    await answerFarewell(deps, link, { reason: 'nivel', comment: '' });
    expect((await leaveView(store)).comments).toEqual([]);
  });

  it('un enlace inventado no vale', async () => {
    expect(await store.farewells.isOpen('hola')).toBe(false);
    expect(await store.farewells.isOpen(randomUUID())).toBe(false);
    await expect(answerFarewell(deps, 'hola', { reason: 'nivel', comment: '' })).rejects.toThrow('ya no vale');
  });

  it('el enlace caduca a los 30 días y la respuesta, al año', async () => {
    const old = await leave();
    id = randomUUID();
    await answerFarewell(deps, await leave(), { reason: 'otro', comment: '' });
    await store.purge(START + 29 * DAY);
    expect(await store.farewells.isOpen(old)).toBe(true);
    await store.purge(START + 31 * DAY);
    expect(await store.farewells.isOpen(old)).toBe(false);
    await store.purge(START + 364 * DAY);
    expect((await leaveView(store)).total).toBe(1);
    await store.purge(START + 367 * DAY);
    expect((await leaveView(store)).total).toBe(0);
  });
});

describe('el correo de quien se va no se queda guardado', () => {
  const emails = async () => (await lite.query<{ email: string | null }>('select email from club_farewells')).rows.map((r) => r.email);
  const store = new PgStore(db);
  beforeEach(async () => { await empty(); });

  it('se borra al enviarlo o al rechazarlo el proveedor', async () => {
    for (const state of ['enviado', 'fallido'] as const) {
      await store.farewells.add('ana@example.com');
      const [mail] = await store.claimMail(1);
      await store.mailDone(mail.id, state);
    }
    expect(await emails()).toEqual([null, null]);
  });

  it('se borra al día siguiente aunque no haya salido', async () => {
    await store.farewells.add('ana@example.com');
    await store.purge(Date.now());
    expect(await emails()).toEqual(['ana@example.com']);
    await store.purge(Date.now() + DAY + 60_000);
    expect(await emails()).toEqual([null]);
  });
});
