import type { Metadata } from 'next';
import Link from 'next/link';
import { MatchCard } from '@/components/match/MatchCard';
import { Tag } from '@/components/match/Tag';
import { Empty } from '@/components/ui/Notice';
import { formatLevelFine, levelOf } from '@/lib/domain/level';
import { awaiting, resultOpensAt, statusTag, teamsFromSeats, type Match } from '@/lib/domain/match';
import type { LevelChange } from '@/lib/domain/rating';
import { scoreText } from '@/lib/domain/score';
import { capital, dayCompact, dayShort } from '@/lib/domain/time';
import { FixtureTasks, fixtureTasksFor } from '@/components/competition/Placed';
import { freshDeps, peopleIn } from '@/lib/queries';
import { shortName } from '@/lib/service/deps';
import { requireActive } from '@/lib/session';
import { outcomeText } from '@/lib/view/played';
import { matchView, type People } from '@/lib/view/match-view';
import { joinBlock } from '@/lib/domain/access';
import { joinNames, limitFrom } from '@/lib/view/text';
import { seatsFor, waiterOf } from '@/lib/domain/waitlist';
import { isMyTurn, offerFor } from '@/lib/view/next-step';

export const metadata: Metadata = { title: 'Mis partidos' };
const PAGE = 20;

function task(m: Match): string {
  if (m.status === 'programado') return 'Reserva la pista y apúntala';
  if (m.status === 'por_resultado') return 'Apunta el resultado';
  return awaiting(m) && m.status === 'propuesto' ? 'Confirma el resultado' : 'Responde a la otra versión';
}

function Task({ match: m, text, title }: { match: Match; text: string; title: string }) {
  return (
    <div className="relative rounded-tarjeta bg-oro-suave p-4 pr-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/app/partidos/${m.id}`} className="text-base font-semibold after:absolute after:inset-0 hover:underline">{text}</Link>
          <p className="cifras">{title}</p>
        </div>
        <Tag tag={statusTag(m)} className="ml-auto flex-none" />
      </div>
    </div>
  );
}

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
  const tasks = await fixtureTasksFor(deps, me.id);
  const now = clock();
  const [all, hopeful, reported] = await Promise.all([
    store.listForMember(me.id), store.social.hopefulFor(me.id), store.social.absencesBy(me.id),
  ]);
  const people = await peopleIn(store, [...all, ...hopeful]);

  const who = { id: me.id, elo: me.elo, level: me.elo === null ? null : levelOf(me.elo), gender: me.gender };
  const canEnter = (m: Match) => joinBlock(m, who, { now, hasLink: false, busyThatDay: all.some((x) => x.day === m.day) }) === null;
  const turns = hopeful.filter((m) => offerFor(m, me.id) === 'turno');
  const lastCalls = hopeful.filter((m) => !turns.includes(m) && waiterOf(m, me.id) && seatsFor(m, me.id) > 0 && canEnter(m));
  const invites = hopeful.filter((m) => offerFor(m, me.id) === 'invitacion' && !lastCalls.includes(m) && canEnter(m));
  const waiting = hopeful.filter((m) => !turns.includes(m) && !lastCalls.includes(m) && waiterOf(m, me.id));
  // Quien ha dicho que alguien no vino ya no tiene que apuntar el resultado.
  const excused = (m: Match) => m.status === 'por_resultado' && reported.some((a) => a.matchId === m.id);
  const todo = all.filter((m) => isMyTurn(m, me.id, now) && !excused(m));
  const rest = all.filter((m) => !todo.includes(m));
  const isNext = (m: Match) => m.status === 'programado' || (m.status === 'por_resultado' && now < resultOpensAt(m));
  const next = rest.filter(isNext);
  const played = rest.filter((m) => !isNext(m)).toReversed();
  const shown = played.slice(0, limit);
  const levels = new Map((await store.levelsIn(shown.map((m) => m.id))).filter((l) => l.memberId === me.id).map((l) => [l.matchId, l]));
  const title = (m: Match) => `${capital(dayShort(m.day))}, ${m.time}`;

  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-8">
      <h1 className="text-pagina">Mis partidos</h1>
      {all.length === 0 && hopeful.length === 0 && tasks.length === 0 && (
        <Empty actions={<>
          <Link href="/app" className="boton boton-principal">Buscar partido</Link>
          <Link href="/app/partidos/nuevo" className="boton boton-secundario">Crear partido</Link>
        </>}>Todavía no tienes partidos. Busca uno de tu nivel o crea el tuyo.</Empty>
      )}
      {tasks.length + todo.length + turns.length + lastCalls.length + invites.length > 0 && (
        <section aria-labelledby="te-toca" className="flex flex-col gap-3">
          <h2 id="te-toca" className="text-seccion">Te toca a ti</h2>
          <FixtureTasks tasks={tasks} />
          {turns.map((m) => (
            <Task key={m.id} match={m} text="Tienes plaza: contesta" title={`${title(m)} · Hasta ${limitFrom(waiterOf(m, me.id)?.until ?? 0, now)}`} />
          ))}
          {lastCalls.map((m) => <Task key={m.id} match={m} title={title(m)} text="Hay una plaza libre: entra quien llegue antes" />)}
          {todo.map((m) => <Task key={m.id} match={m} title={title(m)} text={task(m)} />)}
          {invites.map((m) => <Task key={m.id} match={m} title={title(m)} text="Te invitan a un partido" />)}
        </section>
      )}
      {next.length > 0 && (
        <section aria-labelledby="proximos" className="flex flex-col gap-3">
          <h2 id="proximos" className="text-seccion">Próximos</h2>
          {next.map((m) => <MatchCard key={m.id} match={matchView(m, people, me.id)} title={title(m)} />)}
        </section>
      )}
      {waiting.length > 0 && (
        <section aria-labelledby="en-espera" className="flex flex-col gap-3">
          <h2 id="en-espera" className="text-seccion">En espera</h2>
          {waiting.map((m) => (
            <div key={m.id} className="flex flex-col gap-2">
              <p>Eres el {m.waiting.findIndex((w) => w.memberId === me.id) + 1}.º de la lista de espera.</p>
              <MatchCard match={matchView(m, people, me.id)} title={title(m)} />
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
