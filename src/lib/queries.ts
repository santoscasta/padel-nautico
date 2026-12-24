import 'server-only';
import { cache } from 'react';
import { after } from 'next/server';
import type { Match } from '@/lib/domain/match';
import { pendingWork } from '@/lib/competitions/summary';
import { sendQueued } from '@/lib/outbox';
import { settleDue } from '@/lib/service/matches';
import { getDeps } from '@/lib/store';
import type { Store } from '@/lib/store/types';
import type { People } from '@/lib/view/match-view';

/** Antes de enseñar nada, aplica los plazos vencidos: así lo que se ve es cierto aunque no corra la tarea. */
export const freshDeps = cache(async () => {
  const deps = await getDeps();
  try {
    if ((await settleDue(deps)) > 0) after(sendQueued);
  } catch (e: unknown) {
    console.error('[plazos]', e instanceof Error ? e.message : 'desconocido');
  }
  return deps;
});

export async function peopleIn(store: Store, matches: ReadonlyArray<Match>, extra: ReadonlyArray<string> = []): Promise<People> {
  const ids = [...extra, ...matches.flatMap((m) => m.players.map((p) => p.memberId))];
  return new Map((await store.getMembers([...new Set(ids)])).map((m) => [m.id, m]));
}

const LIVE_COMPETITIONS = 100;

export const pendingForAdmin = cache(async (adminId: string) => {
  const { store, now } = await freshDeps();
  const [requests, reviews, live] = await Promise.all([
    store.membersByStatus('pendiente'), store.listInReview(), store.competitions.list(['inscripcion', 'en_juego'], LIVE_COMPETITIONS),
  ]);
  return { requests, reviews, adminId, competitions: pendingWork(live, now()) };
});
