'use server';
import { ZodError, z } from 'zod';
import { RuleError } from '@/lib/domain/rule';
import { getRateLimiter } from '@/lib/security/rate-limit';
import { answerFarewell } from '@/lib/service/farewell';
import { getDeps } from '@/lib/store';
import type { Result } from './run';

/** Quien contesta ya no tiene cuenta: no hay sesión y basta con el enlace del correo. */
export async function sendLeaveReason(id: string, input: { reason: string | null; comment: string }): Promise<Result> {
  try {
    const deps = await getDeps();
    const link = z.string().max(64).parse(id);
    // El límite va por enlace, y solo cuenta en los que valen: nadie puede agotarlo por los demás.
    if (await deps.store.farewells.isOpen(link) && !(await getRateLimiter().check(`baja:${link}`)).ok) {
      return { ok: false, error: 'No se ha enviado. Espera un minuto y vuelve a probar.' };
    }
    await answerFarewell(deps, link, input);
    return { ok: true };
  } catch (e: unknown) {
    if (e instanceof RuleError) return { ok: false, error: e.message };
    if (!(e instanceof ZodError)) console.error('[baja]', e);
    return { ok: false, error: 'No se ha enviado. Inténtalo otra vez.' };
  }
}
