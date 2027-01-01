import { expect, it } from 'vitest';
import { MemoryStore } from '@/lib/store/memory-store';
import { checkHealth } from '../health';

const NOW = Date.parse('2027-01-02T10:00:00Z');
const MINUTE = 60_000;
const depsWith = (store: MemoryStore) => ({ store, now: () => NOW, adminEmails: [] });
const running = { upMs: 60 * MINUTE, sendsMail: true };

it('todo va bien si la tarea terminó hace poco', async () => {
  const store = new MemoryStore(() => NOW);
  await store.recordRun(NOW - 6 * MINUTE);
  expect(await checkHealth(depsWith(store), running)).toEqual({ ok: true, failing: [] });
});

it('avisa si la tarea lleva más de veinte minutos sin terminar, o no ha terminado nunca', async () => {
  const store = new MemoryStore(() => NOW);
  expect(await checkHealth(depsWith(store), running)).toEqual({ ok: false, failing: ['tarea'] });
  await store.recordRun(NOW - 21 * MINUTE);
  expect((await checkHealth(depsWith(store), running)).failing).toEqual(['tarea']);
});

it('recién arrancada la app, aún no exige que la tarea haya pasado', async () => {
  expect((await checkHealth(depsWith(new MemoryStore(() => NOW)), { ...running, upMs: 5 * MINUTE })).ok).toBe(true);
});

it('avisa de los correos atascados solo si la app envía correos', async () => {
  const store = Object.assign(new MemoryStore(() => NOW), { health: async () => ({ lastRun: NOW, stuckMail: 2 }) });
  expect((await checkHealth(depsWith(store), running)).failing).toEqual(['correo']);
  expect((await checkHealth(depsWith(store), { ...running, sendsMail: false })).ok).toBe(true);
});

it('si la base no contesta, lo dice sin dar detalles', async () => {
  const store = Object.assign(new MemoryStore(() => NOW), { health: async () => { throw new Error('secreto'); } });
  expect(await checkHealth(depsWith(store), running)).toEqual({ ok: false, failing: ['base'] });
});
