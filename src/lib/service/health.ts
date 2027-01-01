/** Si la app funciona por dentro. Lo consulta la vigilancia desde fuera: dice qué falla, nunca el detalle. */
import { MINUTE } from '@/lib/domain/time';
import type { Deps } from './deps';

/** La tarea corre cada cinco minutos: con cuatro pasadas perdidas ya no es casualidad. */
const MAX_QUIET_MS = 20 * MINUTE;
type Part = 'base' | 'tarea' | 'correo';
export type HealthReport = Readonly<{ ok: boolean; failing: ReadonlyArray<Part> }>;
/** `upMs`: cuánto lleva encendida la app. Recién arrancada, la tarea aún no ha podido pasar. */
type Running = Readonly<{ upMs: number; sendsMail: boolean }>;

export async function checkHealth({ store, now }: Deps, { upMs, sendsMail }: Running): Promise<HealthReport> {
  try {
    const { lastRun, stuckMail } = await store.health(now());
    const late = upMs > MAX_QUIET_MS && now() - (lastRun ?? 0) > MAX_QUIET_MS;
    const failing: ReadonlyArray<Part> = [...(late ? ['tarea' as const] : []), ...(sendsMail && stuckMail > 0 ? ['correo' as const] : [])];
    return { ok: failing.length === 0, failing };
  } catch (e: unknown) {
    console.error('[salud]', e instanceof Error ? e.message : 'desconocido');
    return { ok: false, failing: ['base'] };
  }
}
