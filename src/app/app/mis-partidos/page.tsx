import type { Metadata } from 'next';
import Link from 'next/link';
import { MatchCard } from '@/components/match/MatchCard';
import { Tag } from '@/components/match/Tag';
import { Empty } from '@/components/ui/Notice';
import { formatLevelFine, levelOf } from '@/lib/domain/level';
import { resultOpensAt, statusTag, teamsFromSeats, type Match } from '@/lib/domain/match';
import type { LevelChange } from '@/lib/domain/rating';
import { scoreText } from '@/lib/domain/score';
import { dayCompact } from '@/lib/domain/time';
import { TaskList } from '@/components/match/Tasks';
import { fixtureTasksFor } from '@/components/competition/Placed';
import { freshDeps, peopleIn } from '@/lib/queries';
import { shortName } from '@/lib/service/deps';
import { requireActive } from '@/lib/session';
import { outcomeText } from '@/lib/view/played';
import { matchView, type People } from '@/lib/view/match-view';
import { hopesOf, myTasks, whenOf } from '@/lib/view/my-tasks';
import { joinNames } from '@/lib/view/text';

export const metadata: Metadata = { title: 'Mis partidos' };
const PAGE = 20;

function PlayedRow({ match: m, me, people, level }: { match: Match; me: string; people: People; level?: LevelChange }) {
  const result = m.final ?? m.proposal;
  const teams = result?.teams ?? teamsFromSeats(m);
  if (!teams) return null;
  const mineIsB = teams.b.includes(me);
  const [own, rivals] = mineIsB ? [teams.b, teams.a] : [teams.a, teams.b];
  const names = (ids: ReadonlyArray<string>) => ids.filter((id) => id !== me).map((id) => shortName(people.get(id)));
  const move = level && level.outcome !== 'empata' ? `${formatLevelFine(level.before)} → ${formatLevelFine(level.after)}` : null;
  return (
    <li className="relative grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-3 gap-y-1 border-t border-linea py-3 first:border-t-0 sm:grid-cols-[3.5rem_minmax(0,1fr)_auto] sm:items-center">
      <span className="cifras">{dayCompact(m.day)}</span>
      <span className="min-w-0">
        <Link href={`/app/partidos/${m.id}`} className="font-semibold after:absolute after:inset-0 hover:underline">Con {joinNames(names(own))}</Link>
        <span className="block text-menor text-tinta-suave">contra {joinNames(names(rivals))}</span>
      </span>
      {m.status === 'cerrado' && result ? (
        <span className="col-start-2 flex flex-wrap gap-x-3 sm:col-start-3 sm:block sm:text-right">
          <span className="block font-semibold">{outcomeText(result.sets, mineIsB ? 'b' : 'a')}</span>
          <span className="cifras block">{scoreText(result.sets, mineIsB)}</span>
          {(m.friendly || move) && <span className="cifras block text-menor text-tinta-suave">{m.friendly ? 'Amistoso' : move}</span>}
        </span>
      ) : <Tag tag={statusTag(m)} className="col-start-2 justify-self-start sm:col-start-3" />}
    </li>
  );
}

export default async function MyMatchesPage({ searchParams }: PageProps<'/app/mis-partidos'>) {
  const { member: me } = await requireActive();
  const { ver } = await searchParams;
  const limit = Math.min(200, Math.max(PAGE, Number(ver) || PAGE));
  const deps = await freshDeps();
  const { store, now: clock } = deps;
  const now = clock();
  const [fixtures, all, hopeful, reported] = await Promise.all([
    fixtureTasksFor(deps, me.id), store.listForMember(me.id), store.social.hopefulFor(me.id), store.social.absencesBy(me.id),
  ]);
  const people = await peopleIn(store, [...all, ...hopeful]);

  const who = { id: me.id, elo: me.elo, level: me.elo === null ? null : levelOf(me.elo), gender: me.gender };
  const tasks = myTasks({ mine: all, hopeful, excused: reported.map((a) => a.matchId), fixtures, who, now });
  const { waiting } = hopesOf({ mine: all, hopeful, who, now });
  // Un partido por jugar sale siempre entero, aunque además haya algo que hacer con él.
  const isNext = (m: Match) => m.status === 'programado' || (m.status === 'por_resultado' && now < resultOpensAt(m));
  const next = all.filter(isNext);
  const played = all.filter((m) => !isNext(m) && !tasks.some((t) => t.match === m.id)).toReversed();
  const shown = played.slice(0, limit);
  const levels = new Map((await store.levelsIn(shown.map((m) => m.id))).filter((l) => l.memberId === me.id).map((l) => [l.matchId, l]));

  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-8">
      <h1 className="text-pagina">Mis partidos</h1>
      {all.length === 0 && hopeful.length === 0 && tasks.length === 0 && (
        <Empty actions={<>
          <Link href="/app" className="boton boton-principal">Buscar partido</Link>
          <Link href="/app/partidos/nuevo" className="boton boton-secundario">Crear partido</Link>
        </>}>Todavía no tienes partidos. Busca uno de tu nivel o crea el tuyo.</Empty>
      )}
      {tasks.length > 0 && (
        <section aria-labelledby="te-toca" className="flex flex-col gap-3">
          <h2 id="te-toca" className="text-seccion">Te toca a ti</h2>
          <TaskList tasks={tasks} />
        </section>
      )}
      {next.length > 0 && (
        <section aria-labelledby="proximos" className="flex flex-col gap-3">
          <h2 id="proximos" className="text-seccion">Próximos</h2>
          {next.map((m) => <MatchCard key={m.id} match={matchView(m, people, me.id)} title={whenOf(m)} />)}
        </section>
      )}
      {waiting.length > 0 && (
        <section aria-labelledby="en-espera" className="flex flex-col gap-3">
          <h2 id="en-espera" className="text-seccion">En espera</h2>
          {waiting.map((m) => (
            <div key={m.id} className="flex flex-col gap-2">
              <p>Eres el {m.waiting.findIndex((w) => w.memberId === me.id) + 1}.º de la lista de espera.</p>
              <MatchCard action="en-espera" match={matchView(m, people, me.id)} title={whenOf(m)} />
            </div>
          ))}
        </section>
      )}
      {shown.length > 0 && (
        <section aria-labelledby="jugados" className="flex flex-col gap-3">
          <h2 id="jugados" className="text-seccion">Jugados</h2>
          <ul className="tarjeta px-4 py-1">
            {shown.map((m) => <PlayedRow key={m.id} match={m} me={me.id} people={people} level={levels.get(m.id)} />)}
          </ul>
          {played.length > limit && <Link href={`?ver=${limit + PAGE}`} scroll={false} className="boton boton-secundario self-start">Ver más</Link>}
        </section>
      )}
    </div>
  );
}
