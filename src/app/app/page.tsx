import type { Metadata } from 'next';
import Link from 'next/link';
import { CompetitionsRow, fixtureTasksFor } from '@/components/competition/Placed';
import { DayEmpty } from '@/components/match/DayEmpty';
import { DayNav } from '@/components/match/DayNav';
import { TaskStrip } from '@/components/match/Tasks';
import { MatchCard, type CardAction } from '@/components/match/MatchCard';
import { NextMatch } from '@/components/match/NextMatch';
import { Banner } from '@/components/ui/Notice';
import { Segments } from '@/components/ui/Segments';
import { joinBlock, waitBlock } from '@/lib/domain/access';
import { availabilityText } from '@/lib/domain/availability';
import { inRange, levelOf } from '@/lib/domain/level';
import { isFull, isPlayer, kindFits, type Match } from '@/lib/domain/match';
import { addDays, bookingOpensAt, capital, dayLong, dayOf, MAX_DAYS_AHEAD, weekdayOf, type Day } from '@/lib/domain/time';
import { seatsFor, waiterOf } from '@/lib/domain/waitlist';
import { freshDeps, peopleIn } from '@/lib/queries';
import { requireActive } from '@/lib/session';
import type { Member } from '@/lib/store/types';
import { cn } from '@/lib/utils/cn';
import { createHref } from '@/lib/view/create-day';
import { countText, dayState, type DayMatch } from '@/lib/view/day-state';
import { matchView } from '@/lib/view/match-view';
import { myTasks } from '@/lib/view/my-tasks';
import { jumpText, nextDayWith } from '@/lib/view/next-day';
import { Aside } from './Aside';

const urlFor = (day: Day, all: boolean): string => `/app?dia=${day}${all ? '&todos=1' : ''}`;

function suits(m: Match, me: Member): boolean {
  if (isPlayer(m, me.id)) return true;
  return seatsFor(m, me.id, me.gender) > 0 && kindFits(m.kind, me.gender) && (me.elo === null || inRange(me.elo, m.range));
}

const byNeed = (a: Match, b: Match): number => a.time.localeCompare(b.time) || b.players.length - a.players.length;

const daysFrom = (today: Day): ReadonlyArray<Day> => Array.from({ length: MAX_DAYS_AHEAD + 1 }, (_, i) => addDays(today, i));
const chosenDay = (days: ReadonlyArray<Day>, dia: unknown): Day => days.find((d) => d === dia) ?? days[0];

/** El día va en el título, para que el lector de pantalla lo diga al cambiar. */
export async function generateMetadata({ searchParams }: PageProps<'/app'>): Promise<Metadata> {
  const [{ dia }, deps] = await Promise.all([searchParams, freshDeps()]);
  return { title: `Partidos del ${dayLong(chosenDay(daysFrom(dayOf(deps.now())), dia))}` };
}

export default async function MatchesPage({ searchParams }: PageProps<'/app'>) {
  const { member: me } = await requireActive();
  const { dia, todos } = await searchParams;
  const deps = await freshDeps();
  const { store, now: clock } = deps;
  const now = clock();
  const today = dayOf(now);
  const days = daysFrom(today);
  const day = chosenDay(days, dia);
  const all = todos === '1';

  const matches = await store.listScheduled(today, days[MAX_DAYS_AHEAD], me.id);
  const [people, availability, fixtures, own, hopeful, reported] = await Promise.all([
    peopleIn(store, matches), store.social.getAvailability(me.id), fixtureTasksFor(deps, me.id),
    store.listForMember(me.id), store.social.hopefulFor(me.id), store.social.absencesBy(me.id),
  ]);
  const visible = matches.filter((m) => all || suits(m, me));
  const ofDay = matches.filter((m) => m.day === day);
  const fitting = ofDay.filter((m) => suits(m, me)).length;
  const list = visible.filter((m) => m.day === day).toSorted((a, b) => Number(isPlayer(b, me.id)) - Number(isPlayer(a, me.id)) || byNeed(a, b));
  const mine = matches.find((m) => isPlayer(m, me.id));
  const busy = ofDay.some((m) => isPlayer(m, me.id));
  const who = { id: me.id, elo: me.elo, level: me.elo === null ? null : levelOf(me.elo), gender: me.gender };
  const tasks = myTasks({ mine: own, hopeful, excused: reported.map((a) => a.matchId), fixtures, who, now });
  const mustBook = mine !== undefined && tasks.some((t) => t.match === mine.id);
  const actionFor = (m: Match): CardAction => {
    if (isPlayer(m, me.id)) return null;
    if (waiterOf(m, me.id)) return 'en-espera';
    const opts = { now, busyThatDay: busy, hasLink: false };
    if (joinBlock(m, who, opts) === null) return 'unirse';
    return waitBlock(m, who, opts) === null ? 'esperar' : null;
  };
  const canWait = (m: Match): DayMatch['wait'] => (waiterOf(m, me.id) ? 'esta' : waitBlock(m, who, { now, busyThatDay: busy, hasLink: false }) === null ? 'puede' : null);
  const state = dayState(ofDay.map((m) => ({ full: isFull(m), wait: canWait(m) })), list.length);
  // Los propios no cuentan: ya salen en «Tu próximo partido».
  const others = visible.filter((m) => !isPlayer(m, me.id)).map((m) => m.day);
  const later = nextDayWith(others, day, today);
  const when = day === today ? 'hoy' : `el ${weekdayOf(day)}`;
  const count = fitting === ofDay.length || all ? countText(ofDay.length) : `${countText(fitting)} para ti`;
  const hasAlerts = availability.on && availability.slots.length > 0;

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10">
      <div className="flex min-w-0 flex-col gap-5">
        {me.elo === null && (
          <Banner tone="aviso">
            <p className="font-semibold">Te falta el nivel para poder jugar.</p>
            <Link href="/nivel" className="enlace inline-flex min-h-12 items-center">Contestar cinco preguntas</Link>
          </Banner>
        )}
        {mine && <NextMatch match={matchView(mine, people, me.id)} today={today} todo={mustBook ? 'Reserva la pista' : null} />}
        <TaskStrip tasks={tasks.filter((t) => t.match === null || t.match !== mine?.id)} />
        <DayNav days={days.map((d) => ({ day: d, count: visible.filter((m) => m.day === d).length, total: matches.filter((m) => m.day === d).length, href: urlFor(d, all) }))} selected={day} />

        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <h1 className="text-pagina"><span className="sr-only">Partidos del </span>{capital(dayLong(day))}</h1>
            <p className="text-menor text-tinta-suave">
              {list.length > 0 && <><strong className="text-tinta">{count}</strong>{' · '}</>}
              {now >= bookingOpensAt(day) ? 'La pista ya se puede reservar en el Área de Socios.' : `La pista se reserva en el Área de Socios desde el ${weekdayOf(addDays(day, -1))} a las 00:00.`}
            </p>
          </div>
          {list.length > 0 && fitting !== ofDay.length && (
            <Segments label="Qué partidos ver" options={[
              { href: urlFor(day, false), text: 'Para mí', count: fitting, on: !all }, { href: urlFor(day, true), text: 'Todos', count: ofDay.length, on: all },
            ]} />
          )}
        </div>

        {busy && list.length > 1 && <Banner>Ya juegas este día, así que no puedes unirte a otro.</Banner>}
        {state === 'lista' && <h2 className="sr-only">Partidos de este día</h2>}
        {state === 'lista' ? (
          <div key={`${day}${all}`} className={cn('aparece grid grid-cols-1 gap-4', list.length > 1 && 'md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2')}>
            {list.map((m) => <MatchCard key={m.id} match={matchView(m, people, me.id)} action={actionFor(m)} gender={me.gender} />)}
          </div>
        ) : (
          <DayEmpty
            key={day} state={state} day={day} isToday={day === today} total={ofDay.length} allHref={urlFor(day, true)} alerts={hasAlerts ? 'Cambiar mis avisos' : 'Avísame si sale un partido'}
            later={later && { text: jumpText(later.name, others.filter((d) => d === later.day).length), href: urlFor(later.day, all) }}
          />
        )}
      </div>

      <Aside me={me} createHref={state === 'lista' && !busy ? createHref(day) : null} when={when} alerts={state === 'vacio' ? null : availabilityText(availability)}>
        <CompetitionsRow deps={deps} />
      </Aside>
    </div>
  );
}
