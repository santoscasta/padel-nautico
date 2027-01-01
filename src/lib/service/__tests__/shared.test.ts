import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { match } from '@/lib/domain/__tests__/helpers';
import { MemoryStore } from '@/lib/store/memory-store';
import { sharedMatch } from '../shared';

it('el código da el pase; el identificador solo sirve en los abiertos y no lo da', async () => {
  const store = new MemoryStore();
  const open = match(['a'], { id: randomUUID(), code: 'abierto-1' });
  const closed = match(['b'], { id: randomUUID(), code: 'privado-1', visibility: 'privado' });
  for (const m of [open, closed]) await store.commit({ match: m, notices: [], levels: [], expected: null });
  expect(await sharedMatch(store, 'abierto-1')).toMatchObject({ match: { id: open.id }, pass: true });
  expect(await sharedMatch(store, 'privado-1')).toMatchObject({ pass: true });
  expect(await sharedMatch(store, open.id)).toMatchObject({ match: { id: open.id }, pass: false });
  expect(await sharedMatch(store, closed.id)).toBeNull();
  expect(await sharedMatch(store, 'nada')).toBeNull();
});
