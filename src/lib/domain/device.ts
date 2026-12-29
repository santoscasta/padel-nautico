/** Dispositivos que reciben avisos. La dirección la manda el navegador: solo se acepta la de un servicio de avisos conocido. */
import { ECDH } from 'node:crypto';
import { z } from 'zod';

const HOSTS: ReadonlyArray<string> = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com'];
const SUFFIXES: ReadonlyArray<string> = ['.push.apple.com', '.notify.windows.com', '.push.services.mozilla.com'];
export const MAX_DEVICES = 5;

/** Sin esto, cualquiera podría hacer que el servidor llamase a direcciones internas. */
export function isPushEndpoint(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const { protocol, hostname, port, username, password } = new URL(value);
  return protocol === 'https:' && port === '' && username === '' && password === ''
    && (HOSTS.includes(hostname) || SUFFIXES.some((s) => hostname.endsWith(s)));
}

const base64url = (bytes: number) => z.string().max(200)
  .refine((s) => /^[A-Za-z0-9_-]+=*$/.test(s) && Buffer.from(s, 'base64url').length === bytes);

/** Una clave que no es un punto de la curva haría fallar cada envío. */
function isCurvePoint(value: string): boolean {
  try {
    ECDH.convertKey(Buffer.from(value, 'base64url'), 'prime256v1');
    return true;
  } catch {
    return false;
  }
}

export const DeviceSchema = z.object({
  endpoint: z.string().max(1000).refine(isPushEndpoint),
  p256dh: base64url(65).refine(isCurvePoint),
  auth: base64url(16),
});
export type Device = Readonly<z.infer<typeof DeviceSchema>>;
