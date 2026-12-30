import 'server-only';
import { cache } from 'react';
import { after } from 'next/server';
import { can, type Role } from '@/lib/domain/roles';
import { fixtureIds } from '@/lib/domain/fixture-match';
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
  const ids = [...extra, ...matches.flatMap((m) => [...m.players.map((p) => p.memberId), ...fixtureIds(m)])];
  return new Map((await store.getMembers([...new Set(ids)])).map((m) => [m.id, m]));
}

const LIVE_COMPETITIONS = 100;

/** Lo que espera a alguien con ese cargo. Lo que no puede resolver ni se lee ni se cuenta. */
export const pendingFor = cache(async (role: Role) => {
  const { store, now } = await freshDeps();
  const [requests, reviews, live] = await Promise.all([
    can(role, 'altas') ? store.membersByStatus('pendiente') : [],
    can(role, 'resultados') ? store.listInReview() : [],
    can(role, 'torneos') ? store.competitions.list(['inscripcion', 'en_juego'], LIVE_COMPETITIONS) : [],
  ]);
  const competitions = pendingWork(live, now());
  return { requests, reviews, competitions, total: requests.length + reviews.length + competitions };
});
