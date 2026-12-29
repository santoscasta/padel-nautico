import { beforeEach, describe, expect, it } from 'vitest';
import { eloOf, levelOf } from '@/lib/domain/level';
import { instant } from '@/lib/domain/time';
import { MemoryStore } from '@/lib/store/memory-store';
import type { Member } from '@/lib/store/types';
import type { Deps } from '../deps';
import { createMatch, leaveMatch } from '../matches';
import { adjustLevel, setGender } from '../members';

const NOW = instant('2026-12-24', '10:00');
const WHY = 'Juega bastante mejor que su nivel.';
let store: MemoryStore;
let deps: Deps;
const member = (id: string, patch: Partial<Member> = {}): Member => ({
  id, status: 'aprobado', role: 'socio', firstName: id, lastName: 'Ejemplo', memberNumber: id, gender: 'nd', email: `${id}@example.com`,
  elo: eloOf(30), rated: 0, played: 0, won: 0, mail: true, photo: null, reason: null, requestedAt: NOW, decidedAt: NOW, ...patch,
});

beforeEach(async () => {
  store = new MemoryStore(() => NOW);
  deps = { store, now: () => NOW, adminEmails: ['admin@example.com'] };
  for (const m of [member('a'), member('admin'), member('nuevo', { elo: null }), member('fuera', { status: 'suspendido' })]) await store.insertMember(m);
});

describe('ajustar el nivel', () => {
  it('lo cambia, avisa con el motivo y lo deja en el historial', async () => {
    await adjustLevel(deps, 'admin', 'a', '4,2', WHY);
    expect(levelOf((await store.getMember('a'))?.elo ?? 0)).toBe(42);
    expect((await store.listNotices('a', 5))[0].text).toContain(`Motivo: ${WHY}`);
    expect((await store.levelsOf('a', 5))[0]).toMatchObject({ outcome: 'ajuste', matchId: null });
    expect(await store.setInitialElo('a', eloOf(20))).toBe(false);
  });

  it.each(['', '0,9', '7,1', '3,55', 'tres', '8'])('rechaza el nivel «%s»', async (level) => {
    await expect(adjustLevel(deps, 'admin', 'a', level, WHY)).rejects.toThrow('entre 1,0 y 7,0');
  });

  it('exige motivo, un nivel distinto y otra persona', async () => {
    await expect(adjustLevel(deps, 'admin', 'a', '4', '')).rejects.toThrow();
    await expect(adjustLevel(deps, 'admin', 'a', '3,0', WHY)).rejects.toThrow('Ese ya es su nivel.');
    await expect(adjustLevel(deps, 'admin', 'admin', '4', WHY)).rejects.toThrow('otro administrador');
    await expect(adjustLevel(deps, 'admin', 'nuevo', '4', WHY)).rejects.toThrow('aún no tiene nivel');
    await expect(adjustLevel(deps, 'admin', 'fuera', '4', WHY)).rejects.toThrow('acaban de cambiar');
  });
});

it('quien crea un mixto ocupa una plaza de las suyas', async () => {
  await store.insertMember(member('hugo', { gender: 'hombre' }));
  const input = { day: '2026-12-26', time: '19:30', visibility: 'abierto', range: 'parecido', kind: 'mixto', court: null, friendly: true } as const;
  const m = await createMatch(deps, 'hugo', input);
  expect([m.kind, m.friendly, m.players[0].seat]).toEqual(['mixto', true, 2]);
  await expect(createMatch(deps, 'a', input)).rejects.toThrow();
  await expect(setGender(deps, 'hugo', 'mujer')).rejects.toThrow('Sal de él antes');
  await leaveMatch(deps, 'hugo', m.id);
  await setGender(deps, 'hugo', 'mujer');
  expect((await store.getMember('hugo'))?.gender).toBe('mujer');
});
