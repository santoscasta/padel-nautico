import { createHash, timingSafeEqual } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { sendQueued } from '@/lib/outbox';
import { settleDue } from '@/lib/service/matches';
import { settleWishes } from '@/lib/service/wishes';
import { getDeps } from '@/lib/store';

export const maxDuration = 60;
const hash = (s: string) => createHash('sha256').update(s).digest();

function allowed(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  return Boolean(secret) && timingSafeEqual(hash(request.headers.get('authorization') ?? ''), hash(`Bearer ${secret}`));
}

/** Envía recordatorios, cierra plazos y borra lo caducado. La app funciona aunque no se ejecute. */
export async function GET(request: NextRequest) {
  if (!allowed(request)) return new Response(null, { status: 404 });
  const deps = await getDeps();
  const settled = await settleDue(deps);
  await settleWishes(deps);
  const expired = await deps.store.purge(deps.now());
  let failed = 0;
  for (const id of expired) {
    try {
      await deps.store.forget(id);
    } catch (error) {
      // Una cuenta que no se deja borrar no puede parar las demás ni los correos; se reintenta mañana.
      failed += 1;
      console.error('plazos: no se pudo borrar una cuenta caducada', error);
    }
  }
  const sent = await sendQueued();
  await deps.store.recordRun(deps.now());
  return Response.json({ settled, expired: expired.length - failed, failed, ...sent });
}
