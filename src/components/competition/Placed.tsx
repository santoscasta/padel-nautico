/** Piezas de competición para las pantallas de Partidos y Mis partidos. */
import Link from 'next/link';
import { ChevronRight, Trophy } from 'lucide-react';
import { running } from '@/lib/competitions/load';
import { entryOf, proposalTasks, tasksOf, type FixtureTask } from '@/lib/competitions/summary';
import type { Deps } from '@/lib/service/deps';
import { cn } from '@/lib/utils/cn';

/** Una fila fija bajo el título de Partidos: destaca si hay algo abierto o en juego. */
export async function CompetitionsRow({ deps }: { deps: Deps }) {
  const entry = entryOf(await running(deps), deps.now());
  return (
    <Link href={entry.href} className={cn('flex min-h-14 items-center gap-3 rounded-campo px-4 py-2 font-semibold', entry.live ? 'bg-oro-suave hover:bg-oro' : 'bg-blanco hover:bg-cielo-suave')}>
      <Trophy aria-hidden="true" size={22} className="flex-none" />
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <span className="sm:hidden">{entry.short}</span><span className="max-sm:hidden">{entry.text}</span>
      </span>
      <ChevronRight aria-hidden="true" className="flex-none" />
    </Link>
  );
}

export async function fixtureTasksFor(deps: Deps, me: string): Promise<ReadonlyArray<FixtureTask>> {
  const mine = (await running(deps)).filter((s) => s.pairs.some((p) => p.players.includes(me)));
  const states = mine.filter((s) => s.competition.status === 'en_juego');
  const ids = states.flatMap((s) => s.fixtures.flatMap((f) => (f.status === 'con_fecha' && f.matchId ? [f.matchId] : [])));
  const [matches, muted] = await Promise.all([deps.store.competitions.matches(ids), deps.store.social.mutes(me)]);
  return [...proposalTasks(mine, deps.now(), me, muted), ...tasksOf(states, matches, me)];
}

/** Propuestas de pareja, «Pon fecha a tu cruce» y «Contesta a la fecha propuesta», para «Te toca a ti». */
export function FixtureTasks({ tasks }: { tasks: ReadonlyArray<FixtureTask> }) {
  return tasks.map((t) => (
    <div key={t.id} className="relative rounded-tarjeta bg-oro-suave p-4">
      <Link href={t.href} className="text-base font-semibold after:absolute after:inset-0 hover:underline">{t.text}</Link>
      <p className="cifras [overflow-wrap:anywhere]">{t.title}</p>
    </div>
  ));
}
