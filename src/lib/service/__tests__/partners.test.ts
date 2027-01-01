/** Invitar a gente con la que ya se ha jugado, aunque no esté guardada. */
import { beforeEach, expect, it } from 'vitest';
import type { Seat } from '@/lib/domain/match';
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
const member = (id: string): Member => ({
  id, status: 'aprobado', role: 'socio', firstName: id.toUpperCase(), lastName: 'Ejemplo', memberNumber: id, gender: 'nd', email: `${id}@example.com`,
  elo: 1200, rated: 10, played: 10, won: 5, mail: true, photo: null, reason: null, requestedAt: now, decidedAt: now,
});
const input = (day: string): matches.NewMatch => ({ day, time: '19:30', visibility: 'abierto', range: 'parecido', kind: 'todos', court: null });

beforeEach(async () => {
  now = instant('2026-12-24', '10:00');
  store = new MemoryStore(() => now);
  deps = { store, now: () => now, adminEmails: [] };
  for (const id of ['a', 'b', 'c', 'd', 'e']) await store.insertMember(member(id));
  const m = await matches.createMatch(deps, 'a', input('2026-12-24'));
  for (const [i, id] of ['b', 'c', 'd'].entries()) await matches.joinMatch(deps, id, m.id, (i + 2) as Seat, m.code);
  now = instant('2026-12-24', '22:00');
  await matches.settleDue(deps);
});

it('ofrece primero a los guardados y después a quien ha jugado contigo, sin repetir ni incluir bajas', async () => {
  await social.saveCompanions(deps, 'a', ['c']);
  await store.updateMember('d', ['aprobado'], { status: 'suspendido' });
  const found = await seats.invitablePeople(deps, 'a');
  expect([found.companions.map((p) => p.id), found.partners.map((p) => p.id)]).toEqual([['c'], ['b']]);
});

it('deja invitarlos al crear y después, pero no a quien no ha jugado contigo', async () => {
  const m = await matches.createMatch(deps, 'a', { ...input('2026-12-26'), invite: ['b'] });
  await seats.inviteCompanions(deps, 'a', m.id, ['c']);
  expect((await store.getMatch(m.id))?.invites.map((i) => i.memberId)).toEqual(['b', 'c']);
  await expect(seats.inviteCompanions(deps, 'a', m.id, ['e'])).rejects.toThrow('con quien hayas jugado');
});
