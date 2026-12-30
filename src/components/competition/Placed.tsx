/** Piezas de competición para las pantallas de Partidos y Mis partidos. */
import Link from 'next/link';
import { ChevronRight, Trophy } from 'lucide-react';
import { running } from '@/lib/competitions/load';
import { enrolledIn, entryOf, myLine, proposalTasks, tasksOf, type FixtureTask } from '@/lib/competitions/summary';
import type { Deps } from '@/lib/service/deps';
import { cn } from '@/lib/utils/cn';
import { withOrigin } from '@/lib/view/origin';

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

/** El acceso fijo a las competiciones en las que juega, haya o no algo pendiente. */
export async function MyCompetitions({ deps, me }: { deps: Deps; me: string }) {
  const mine = enrolledIn(await running(deps), me);
  if (mine.length === 0) return null;
  return (
    <section aria-labelledby="mis-competiciones" className="flex flex-col gap-3">
      <h2 id="mis-competiciones" className="text-seccion">Mis competiciones</h2>
      <ul className="tarjeta overflow-hidden">
        {mine.map((s) => (
          <li key={s.competition.id} className="border-t border-linea first:border-t-0">
            <Link href={withOrigin(`/app/competiciones/${s.competition.id}`, 'mis-partidos')} className="fila">
              <Trophy aria-hidden="true" size={22} className="flex-none" />
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{s.competition.name}<span className="block text-menor font-normal">{myLine(s, me, deps.now())}</span></span>
              <ChevronRight aria-hidden="true" className="flex-none" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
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
