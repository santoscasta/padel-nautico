import { beforeEach, describe, expect, it, vi } from 'vitest';
import { instant } from '@/lib/domain/time';
import type { Seat } from '@/lib/domain/match';
import { MemoryStore } from '@/lib/store/memory-store';
import type { Member } from '@/lib/store/types';
import { markChatRead, sendMessage } from '../chat';
import type { Deps } from '../deps';
import * as matches from '../matches';
import * as seats from '../seats';

const SAT = '2026-12-26';
const MINUTE = 60_000;
let now: number;
let store: MemoryStore;
let deps: Deps;
let id: string;
const at = (day: string, clock: string) => { now = instant(day, clock); };
const member = (key: string): Member => ({
  id: key, status: 'aprobado', role: 'socio', firstName: key.toUpperCase(), lastName: 'Ejemplo', memberNumber: key, gender: 'nd', email: `${key}@example.com`,
  elo: 1200, rated: 10, played: 10, won: 5, mail: true, photo: null, reason: null, requestedAt: now, decidedAt: now,
});
const chats = async (who: string) => (await store.listNotices(who, 50)).filter((n) => n.kind === 'chat');
const texts = async () => (await store.chat.messages(id, 100)).map((x) => `${x.memberId}: ${x.text}`);
const device = (who: string) => store.saveDevice(who, { endpoint: `https://fcm.googleapis.com/${who}`, p256dh: 'x', auth: 'x' });

beforeEach(async () => {
  at('2026-12-24', '10:00');
  store = new MemoryStore(() => now);
  deps = { store, now: () => now, adminEmails: ['admin@example.com'] };
  for (const who of ['a', 'b', 'c', 'd', 'e', 'admin']) await store.insertMember(member(who));
  const m = await matches.createMatch(deps, 'a', { day: SAT, time: '19:30', visibility: 'abierto', range: 'parecido', kind: 'todos', court: null });
  id = m.id;
  await matches.joinMatch(deps, 'b', id, 2 as Seat, null);
});

describe('quién escribe', () => {
  it('los jugadores, y en orden', async () => {
    await sendMessage(deps, 'a', id, '¿Quién lleva botes?');
    now += 1;
    await sendMessage(deps, 'b', id, ' Yo ');
    expect(await texts()).toEqual(['a: ¿Quién lleva botes?', 'b: Yo']);
  });
  it('nadie más: ni otro socio, ni un administrador, ni quien espera plaza', async () => {
    for (const [i, who] of ['c', 'd'].entries()) await matches.joinMatch(deps, who, id, (i + 3) as Seat, null);
    await seats.waitForSeat(deps, 'e', id, null);
    for (const who of ['e', 'admin']) await expect(sendMessage(deps, who, id, 'Hola')).rejects.toThrow('No encontramos este partido');
    await expect(sendMessage(deps, 'a', 'no-existe', 'Hola')).rejects.toThrow('No encontramos este partido');
    expect(await texts()).toEqual([]);
  });
  it('quien se da de baja deja de poder', async () => {
    await matches.leaveMatch(deps, 'b', id);
    await expect(sendMessage(deps, 'b', id, 'Hola')).rejects.toThrow('No encontramos este partido');
  });
  it('hasta una hora después de acabar', async () => {
    at(SAT, '21:59');
    await sendMessage(deps, 'a', id, 'Me dejé la toalla');
    at(SAT, '22:00');
    await expect(sendMessage(deps, 'a', id, 'Tarde')).rejects.toThrow('El partido ha terminado');
    expect(await texts()).toHaveLength(1);
  });
});

describe('avisos', () => {
  it('avisa a los demás, no a quien escribe, sin nombre, contenido ni correo', async () => {
    await device('b');
    await sendMessage(deps, 'a', id, 'Secreto');
    expect(await chats('a')).toEqual([]);
    expect(await chats('b')).toMatchObject([{ text: 'Mensajes nuevos en tu partido del sábado 26, 19:30.', href: `/app/partidos/${id}?tarea=mensajes` }]);
    expect((await store.claimPush(now, 20)).filter((p) => p.tag.endsWith('mensajes')).map((p) => p.body)).toEqual(['Mensajes nuevos en tu partido del sábado 26, 19:30.']);
    expect((await store.claimMail(50)).filter((x) => x.kind === 'chat')).toEqual([]);
  });
  it('varios seguidos son un solo aviso; pasado un cuarto de hora vuelve a sonar, sin acumularse', async () => {
    await device('b');
    await sendMessage(deps, 'a', id, 'Uno');
    now += 14 * MINUTE;
    await sendMessage(deps, 'a', id, 'Dos');
    const pushes = async () => (await store.claimPush(now, 20)).filter((p) => p.tag.endsWith('mensajes')).length;
    expect(await pushes()).toBe(1);
    now += MINUTE;
    await sendMessage(deps, 'a', id, 'Llego tarde');
    expect(await pushes()).toBe(1);
    expect(await chats('b')).toHaveLength(1);
  });
  it('dos a la vez no duplican el aviso', async () => {
    await matches.joinMatch(deps, 'c', id, 3 as Seat, null);
    await Promise.all([sendMessage(deps, 'a', id, 'Uno'), sendMessage(deps, 'b', id, 'Dos')]);
    expect(await chats('c')).toHaveLength(1);
  });
  it('tras leerlos, el siguiente vuelve a avisar', async () => {
    await sendMessage(deps, 'a', id, 'Uno');
    await markChatRead(deps, 'b', id);
    expect((await chats('b'))[0].readAt).toBe(now);
    await sendMessage(deps, 'a', id, 'Dos');
    expect((await chats('b')).filter((n) => n.readAt === null)).toHaveLength(1);
  });
  it('de noche espera a la mañana y no tapa otro aviso del partido', async () => {
    await device('b');
    at('2026-12-25', '23:00');
    await matches.setCourt(deps, 'a', id, 2, 'a');
    await sendMessage(deps, 'a', id, 'Pista 2');
    at(SAT, '08:00');
    expect((await store.claimPush(now, 20)).map((p) => p.body).toSorted()).toEqual(['Mensajes nuevos en tu partido del sábado 26, 19:30.', 'Pista 2 para el sábado 26, 19:30.']);
  });
  it('a quien se da de baja no le suena después un mensaje que ya no puede leer', async () => {
    await sendMessage(deps, 'a', id, 'Uno');
    await matches.leaveMatch(deps, 'b', id);
    expect(await chats('b')).toEqual([]);
  });
  it('si se cancela el partido, solo queda el aviso de la cancelación', async () => {
    await sendMessage(deps, 'a', id, 'Uno');
    await matches.cancelMatch(deps, 'a', id);
    expect(await chats('b')).toEqual([]);
  });
  it('si falla el aviso, el mensaje queda enviado: repetirlo lo duplicaría', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(store, 'addNotice').mockRejectedValue(new Error('caída'));
    await sendMessage(deps, 'a', id, 'Hola');
    expect(await texts()).toEqual(['a: Hola']);
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});

describe('cuánto se guardan', () => {
  it('al borrar la cuenta se van sus mensajes', async () => {
    await sendMessage(deps, 'a', id, 'Uno');
    await sendMessage(deps, 'b', id, 'Dos');
    await store.forget('a');
    expect(await texts()).toEqual(['b: Dos']);
  });
  it('se borran 30 días después del partido', async () => {
    await sendMessage(deps, 'a', id, 'Uno');
    await store.purge(instant('2027-01-25', '12:00'));
    expect(await texts()).toHaveLength(1);
    await store.purge(instant('2027-01-26', '12:00'));
    expect(await texts()).toEqual([]);
  });
});
