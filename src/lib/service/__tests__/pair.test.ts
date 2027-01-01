import { beforeEach, describe, expect, it } from 'vitest';
import { eloOf } from '@/lib/domain/level';
import { instant } from '@/lib/domain/time';
import { MemoryStore } from '@/lib/store/memory-store';
import type { Member } from '@/lib/store/types';
import type { Deps } from '../deps';
import * as matches from '../matches';
import * as seats from '../seats';
import * as social from '../social';

let now: number;
let store: MemoryStore;
let deps: Deps;
const DAY = '2026-12-26';
const member = (id: string, patch: Partial<Member> = {}): Member => ({
  id, status: 'aprobado', role: 'socio', firstName: id.toUpperCase(), lastName: 'Ejemplo', memberNumber: id, gender: 'nd', email: `${id}@example.com`,
  elo: 1200, rated: 10, played: 10, won: 5, mail: true, photo: null, reason: null, requestedAt: now, decidedAt: now, ...patch,
});
const open: matches.NewMatch = { day: DAY, time: '19:30', visibility: 'abierto', range: 'parecido', kind: 'todos', court: null };

beforeEach(async () => {
  now = instant('2026-12-24', '10:00');
  store = new MemoryStore(() => now);
  deps = { store, now: () => now, adminEmails: [] };
  for (const id of ['a', 'b', 'c', 'x']) await store.insertMember(member(id));
  await store.social.addCompanions('b', ['c']);
});

describe('unirse con pareja', () => {
  it('entra quien se une y la otra persona recibe su plaza guardada y puede aceptarla', async () => {
    const m = await matches.createMatch(deps, 'a', open);
    const joined = await matches.joinMatch(deps, 'b', m.id, 3, null, 'c');
    expect(joined.waiting.map((w) => w.memberId)).toEqual(['c']);
    expect((await store.listNotices('c', 5)).map((n) => n.kind)).toEqual(['turno']);
    expect((await matches.joinMatch(deps, 'c', m.id, 4, null)).players).toHaveLength(3);
  });
  it('en un privado, la pareja entra sin necesitar el enlace', async () => {
    const m = await matches.createMatch(deps, 'a', { ...open, visibility: 'privado' });
    await matches.joinMatch(deps, 'b', m.id, 3, m.code, 'c');
    expect((await matches.joinMatch(deps, 'c', m.id, 4, null)).players).toHaveLength(3);
  });
  it('no vale cualquiera: hay que haber jugado o tenerle guardado', async () => {
    const m = await matches.createMatch(deps, 'a', open);
    await expect(matches.joinMatch(deps, 'b', m.id, 3, null, 'x')).rejects.toThrow('Solo puedes unirte con tus compañeros');
  });
  it('ocupado u otro nivel dan el mismo mensaje, y quien se une no entra a medias', async () => {
    const m = await matches.createMatch(deps, 'a', open);
    const say = async () => matches.joinMatch(deps, 'b', m.id, 3, null, 'c').then(() => 'entra', (e: Error) => e.message);
    await matches.createMatch(deps, 'c', { ...open, time: '09:00' });
    const busy = await say();
    await store.updateMember('c', ['aprobado'], { elo: eloOf(60) } as never);
    expect(busy).toContain('No podemos guardarle plaza');
    expect(await say()).toBe(busy);
    expect((await store.getMatch(m.id))?.players).toHaveLength(1);
  });
  it('un silencio no se nota: quien se une entra igual y a la otra persona no le llega nada', async () => {
    const m = await matches.createMatch(deps, 'a', open);
    await store.social.setMute('c', 'b', true);
    expect((await matches.joinMatch(deps, 'b', m.id, 3, null, 'c')).players).toHaveLength(2);
    expect(await store.listNotices('c', 5)).toEqual([]);
    expect(await store.social.hopefulFor('c')).toEqual([]);
  });
  it('solo se silencia a quien le ha invitado', async () => {
    await expect(social.setMute(deps, 'c', 'b', true)).rejects.toThrow('Solo puedes silenciar');
    const m = await matches.createMatch(deps, 'a', open);
    await matches.joinMatch(deps, 'b', m.id, 3, null, 'c');
    await social.setMute(deps, 'c', 'b', true);
    expect(await store.social.mutes('c')).toEqual(['b']);
    await social.setMute(deps, 'c', 'b', false);
    expect(await store.social.mutes('c')).toEqual([]);
  });
  it('cuenta para el máximo de invitaciones del día', async () => {
    const m = await matches.createMatch(deps, 'a', open);
    await matches.joinMatch(deps, 'b', m.id, 3, null, 'c');
    expect(await store.social.invitesSince('b', instant('2026-12-24', '00:00'))).toBe(1);
    expect(seats.MAX_INVITES_PER_DAY).toBeGreaterThan(1);
  });
});
