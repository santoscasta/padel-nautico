/** Piezas de competición para las pantallas de Partidos y Mis partidos. */
import Link from 'next/link';
import { ChevronRight, Trophy } from 'lucide-react';
import { running } from '@/lib/competitions/load';
import { entryOf, proposalTasks, tasksOf, type FixtureTask } from '@/lib/competitions/summary';
import type { Deps } from '@/lib/service/deps';
import { cn } from '@/lib/utils/cn';

/** Fila de torneos para la columna de extras: destaca si hay algo abierto o en juego. */
export async function CompetitionsRow({ deps }: { deps: Deps }) {
  const entry = entryOf(await running(deps), deps.now());
  return (
    <Link href={entry.href} className={cn('fila', entry.live && 'fila-viva')}>
      <Trophy aria-hidden="true" size={22} className="flex-none" />
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">Torneos y liga{entry.live && <span className="block text-menor font-normal">{entry.text}</span>}</span>
      <ChevronRight aria-hidden="true" className="flex-none" />
    </Link>
  );
}

/** Lo que esperan de ti en torneos y ligas. */
export async function fixtureTasksFor(deps: Deps, me: string): Promise<ReadonlyArray<FixtureTask>> {
  const mine = (await running(deps)).filter((s) => s.pairs.some((p) => p.players.includes(me)));
  const states = mine.filter((s) => s.competition.status === 'en_juego');
  const ids = states.flatMap((s) => s.fixtures.flatMap((f) => (f.status === 'con_fecha' && f.matchId ? [f.matchId] : [])));
  const [matches, muted] = await Promise.all([deps.store.competitions.matches(ids), deps.store.social.mutes(me)]);
  return [...proposalTasks(mine, deps.now(), me, muted), ...tasksOf(states, matches, me)];
}
