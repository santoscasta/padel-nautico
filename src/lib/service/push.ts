/** Envío de los avisos al móvil. Los avisos ya están guardados; aquí solo se vacía la cola. */
import { generateVAPIDKeys, sendNotification } from 'web-push';
import type { Device } from '@/lib/domain/device';
import type { OutgoingPush, VapidKeys } from '@/lib/store/types';
import type { Deps } from './deps';

const BATCH = 20;
const MAX_MS = 40_000;
const TIMEOUT_MS = 8000;
const TTL_SECONDS = 12 * 60 * 60;
const GONE: ReadonlyArray<number> = [404, 410];

type Sent = 'ok' | 'gone' | 'later' | 'failed';
export type PushSend = (device: Device, payload: string, keys: VapidKeys, subject: string) => Promise<Sent>;

const statusOf = (e: unknown): number =>
  typeof e === 'object' && e !== null && 'statusCode' in e ? Number(e.statusCode) : 0;

const sendReal: PushSend = async ({ endpoint, p256dh, auth }, payload, keys, subject) => {
  try {
    await sendNotification({ endpoint, keys: { p256dh, auth } }, payload, {
      vapidDetails: { subject, ...keys }, TTL: TTL_SECONDS, timeout: TIMEOUT_MS, urgency: 'high',
    });
    return 'ok';
  } catch (e: unknown) {
    const status = statusOf(e);
    if (GONE.includes(status)) return 'gone';
    // Nunca se escribe la dirección: identifica el teléfono de una persona.
    console.error('[móvil] aviso no entregado, estado', status);
    return status === 0 || status === 429 || status >= 500 ? 'later' : 'failed';
  }
};

/** Las crea la app la primera vez y no salen de su base de datos. */
export async function pushKeys({ store }: Deps): Promise<VapidKeys> {
  return (await store.getVapid()) ?? store.initVapid(generateVAPIDKeys());
}

export type PushConfig = Readonly<{ subject: string; send?: PushSend }>;

/** Devuelve cuántos avisos han llegado al menos a un dispositivo. */
export async function deliverPush(deps: Deps, { subject, send = sendReal }: PushConfig): Promise<number> {
  const stopAt = deps.now() + MAX_MS;
  const keys = await pushKeys(deps);

  const deliver = async ({ id, body, tag, devices }: OutgoingPush): Promise<Sent> => {
    const payload = JSON.stringify({ body, tag, href: `/app/avisos/${id}` });
    const results = await Promise.all(devices.map(async (device) => {
      const result = await send(device, payload, keys, subject);
      if (result === 'gone') await deps.store.removeDevice(device.endpoint);
      return result;
    }));
    const outcome = (['ok', 'later'] as const).find((r) => results.includes(r)) ?? 'failed';
    await deps.store.pushDone(id, outcome === 'ok' ? 'enviado' : outcome === 'later' ? 'pendiente' : 'fallido');
    return outcome;
  };

  let sent = 0;
  for (;;) {
    const queue = await deps.store.claimPush(deps.now(), BATCH);
    const results = await Promise.all(queue.map(deliver));
    sent += results.filter((r) => r === 'ok').length;
    // Si algo falla por un corte pasajero, se deja para la próxima vez en lugar de insistir ahora.
    if (queue.length < BATCH || results.includes('later') || deps.now() > stopAt) return sent;
  }
}

/** Prueba en un solo dispositivo, a petición de su dueño. */
export async function sendTest(deps: Deps, memberId: string, device: Device, { subject, send = sendReal }: PushConfig): Promise<boolean> {
  if (!(await deps.store.hasDevice(memberId, device.endpoint))) return false;
  const body = 'Los avisos funcionan. Te escribiremos solo cuando haga falta.';
  return (await send(device, JSON.stringify({ body, tag: 'prueba', href: '/app/avisos' }), await pushKeys(deps), subject)) === 'ok';
}
