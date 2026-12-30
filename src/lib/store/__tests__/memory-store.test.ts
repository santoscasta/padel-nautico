/** Lo que el almacén en memoria tiene que hacer igual que la base de datos. */
import { beforeEach, expect, it } from 'vitest';
import { MemoryStore } from '../memory-store';
import type { Member } from '../types';

const NOW = Date.parse('2026-12-24T10:00:00Z');
const member = (id: string, patch: Partial<Member> = {}): Member => ({
  id, status: 'aprobado', role: 'socio', firstName: id, lastName: 'Ejemplo', memberNumber: null, gender: 'nd',
  email: `${id}@example.com`, elo: 1200, rated: 0, played: 0, won: 0, mail: true, photo: null, reason: null,
  requestedAt: NOW, decidedAt: NOW, ...patch,
});
let store: MemoryStore;
beforeEach(async () => {
  store = new MemoryStore(() => NOW);
  await store.insertMember(member('eva'));
});

it('guarda el motivo de un ajuste en el historial de esa persona', async () => {
  await store.adjustElo({ memberId: 'eva', adminId: 'ana', before: 1200, after: 1400, reason: 'Juega mejor que su nivel.' });
  expect(await store.levelsOf('eva', 5)).toMatchObject([{ outcome: 'ajuste', after: 1400, reason: 'Juega mejor que su nivel.' }]);
  expect(await store.levelsOf('ana', 5)).toEqual([]);
});

it('quien borra su cuenta puede volver a pedir el alta, pero nadie más se da de alta dos veces', async () => {
  expect(await store.insertMember(member('eva'))).toBe(false);
  await store.forget('eva');
  expect(await store.insertMember(member('eva', { status: 'pendiente', firstName: 'Nueva' }))).toBe(true);
  expect(await store.getMember('eva')).toMatchObject({ status: 'pendiente', firstName: 'Nueva' });
});
