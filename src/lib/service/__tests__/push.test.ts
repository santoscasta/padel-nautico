import { generateVAPIDKeys } from 'web-push';
import { describe, expect, it, vi } from 'vitest';
import { DeviceSchema, isPushEndpoint } from '@/lib/domain/device';
import type { OutgoingPush } from '@/lib/store/types';
import { MemoryStore } from '@/lib/store/memory-store';
import type { Deps } from '../deps';
import { deliverPush, pushKeys, type PushSend } from '../push';

const device = (n: number) => ({ endpoint: `https://web.push.apple.com/${n}`, p256dh: 'p', auth: 'a' });

function setup(queue: ReadonlyArray<OutgoingPush>) {
  const store = new MemoryStore(() => 0);
  vi.spyOn(store, 'claimPush').mockResolvedValueOnce(queue).mockResolvedValue([]);
  const done = vi.spyOn(store, 'pushDone');
  const deps: Deps = { store, now: () => 0, adminEmails: [] };
  return { store, deps, done };
}
const push = (id: string, ...devices: number[]): OutgoingPush => ({ id, body: 'Hola', tag: '/app', devices: devices.map(device) });

describe('direcciones de avisos', () => {
  it('acepta los servicios conocidos y rechaza cualquier otra', () => {
    for (const ok of ['https://fcm.googleapis.com/fcm/send/x', 'https://web.push.apple.com/x', 'https://db5p.notify.windows.com/w/?t=1']) {
      expect(isPushEndpoint(ok)).toBe(true);
    }
    for (const bad of [
      'http://fcm.googleapis.com/x', 'https://localhost/x', 'https://127.0.0.1/', 'https://fcm.googleapis.com.malo.es/x',
      'https://malonotify.windows.com.es/', 'https://a@fcm.googleapis.com/x', 'https://fcm.googleapis.com:8443/x', 'nada',
    ]) expect(isPushEndpoint(bad)).toBe(false);
  });
  it('exige claves con la longitud correcta', () => {
    const key = (n: number) => Buffer.alloc(n, 4).toString('base64url');
    const good = { endpoint: 'https://web.push.apple.com/x', p256dh: generateVAPIDKeys().publicKey, auth: key(16) };
    expect(DeviceSchema.safeParse(good).success).toBe(true);
    expect(DeviceSchema.safeParse({ ...good, auth: key(8) }).success).toBe(false);
    expect(DeviceSchema.safeParse({ ...good, p256dh: key(65) }).success).toBe(false);
  });
});

describe('deliverPush', () => {
  it('basta con que llegue a un dispositivo y olvida los que ya no existen', async () => {
    const { store, deps, done } = setup([push('uno', 1, 2)]);
    await store.saveDevice('ana', device(1));
    await store.saveDevice('ana', device(2));
    const send: PushSend = async (d) => (d.endpoint.endsWith('1') ? 'gone' : 'ok');
    expect(await deliverPush(deps, { subject: 'https://pala.test', send })).toBe(1);
    expect(done).toHaveBeenCalledWith('uno', 'enviado');
    expect([await store.hasDevice('ana', device(1).endpoint), await store.hasDevice('ana', device(2).endpoint)]).toEqual([false, true]);
  });
  it('un corte pasajero lo deja para otra vez; sin dispositivos o rechazado, no insiste', async () => {
    const { deps, done } = setup([push('corte', 1), push('sin'), push('mal', 2)]);
    const send: PushSend = async (d) => (d.endpoint.endsWith('1') ? 'later' : 'failed');
    expect(await deliverPush(deps, { subject: 'https://pala.test', send })).toBe(0);
    expect(done.mock.calls).toEqual(expect.arrayContaining([['corte', 'pendiente'], ['sin', 'fallido'], ['mal', 'fallido']]));
  });
  it('crea las claves una sola vez', async () => {
    const { deps } = setup([]);
    const first = await pushKeys(deps);
    expect(first.publicKey.length).toBeGreaterThan(80);
    expect(await pushKeys(deps)).toEqual(first);
  });
});

describe('dispositivos', () => {
  it('guarda cinco por persona, pasa al último que entra y solo su dueño lo quita', async () => {
    const store = new MemoryStore(() => 0);
    for (const n of [1, 2, 3, 4, 5, 6]) await store.saveDevice('ana', device(n));
    expect(await store.hasDevice('ana', device(1).endpoint)).toBe(false);
    await store.saveDevice('bea', device(6));
    expect(await store.hasDevice('ana', device(6).endpoint)).toBe(false);
    await store.removeDevice(device(6).endpoint, 'ana');
    expect(await store.hasDevice('bea', device(6).endpoint)).toBe(true);
  });
});
