import Link from 'next/link';
import { joinBlock } from '@/lib/domain/access';
import { ChevronRight } from 'lucide-react';
import { DayNav } from '@/components/match/DayNav';
import { MatchCard } from '@/components/match/MatchCard';
import { Calado } from '@/components/profile/Calado';
import { Banner, Empty } from '@/components/ui/Notice';
import { SwitchLink } from '@/components/ui/SwitchLink';
import { availabilityText } from '@/lib/domain/availability';
import { inRange, isProvisional, levelBand, levelOf } from '@/lib/domain/level';
import { seatsFor } from '@/lib/domain/waitlist';
import { isPlayer, kindFits, statusTag, type Match } from '@/lib/domain/match';
import {
  addDays, bookingOpensAt, capital, dayLong, dayOf, dayShort, MAX_DAYS_AHEAD, weekdayOf, type Day,
} from '@/lib/domain/time';
import { CompetitionsRow } from '@/components/competition/Placed';
import { freshDeps, peopleIn } from '@/lib/queries';
import { requireActive } from '@/lib/session';
import type { Member } from '@/lib/store/types';
import { matchView } from '@/lib/view/match-view';
import { nextDayWith } from '@/lib/view/next-day';

const urlFor = (day: Day, all: boolean): string => `/app?dia=${day}${all ? '&todos=1' : ''}`;

function suits(m: Match, me: Member): boolean {
  if (isPlayer(m, me.id)) return true;
  return seatsFor(m, me.id, me.gender) > 0 && kindFits(m.kind, me.gender) && (me.elo === null || inRange(me.elo, m.range));
}

const byNeed = (a: Match, b: Match): number => a.time.localeCompare(b.time) || b.players.length - a.players.length;

function NextMatch({ match, today }: { match: Match; today: Day }) {
  const day = match.day === today ? 'Hoy' : capital(dayShort(match.day));
  return (
    <Link href={`/app/partidos/${match.id}`} className="flex min-h-14 items-center gap-3 rounded-campo bg-tinta px-4 py-3 text-blanco hover:bg-rio">
      <span className="min-w-0 flex-1">
        <span className="block text-etiqueta">Tu próximo partido</span>
        <span className="block font-semibold"><span className="cifras">{day}, {match.time}</span>&nbsp;· <span className="inline-block">{statusTag(match).text}</span></span>
      </span>
      <ChevronRight aria-hidden="true" className="flex-none" />
    </Link>
  );
}

function LevelPanel({ me }: { me: Member & { elo: number } }) {
  return (
    <section className="tarjeta flex flex-col gap-4 p-5" aria-labelledby="tu-nivel">
      <h2 id="tu-nivel" className="text-seccion">Tu nivel: {levelBand(me.elo).name}</h2>
      <Calado elo={me.elo} rated={me.rated} />
      <p className="text-menor text-tinta-suave">{isProvisional(me.rated) ? 'Provisional' : 'Estable'}</p>
      <Link href="/app/perfil" className="enlace inline-flex min-h-12 items-center self-start">Ver mi perfil</Link>
    </section>
  );
}

export default async function MatchesPage({ searchParams }: PageProps<'/app'>) {
  const { member: me } = await requireActive();
  const { dia, todos } = await searchParams;
  const deps = await freshDeps();
  const { store, now: clock } = deps;
  const now = clock();
  const today = dayOf(now);
  const days = Array.from({ length: MAX_DAYS_AHEAD + 1 }, (_, i) => addDays(today, i));
  const day = days.find((d) => d === dia) ?? today;
  const all = todos === '1';

  const matches = await store.listScheduled(today, days[MAX_DAYS_AHEAD], me.id);
  const [people, availability] = await Promise.all([peopleIn(store, matches), store.social.getAvailability(me.id)]);
  const visible = matches.filter((m) => all || suits(m, me));
  const list = visible.filter((m) => m.day === day).toSorted(byNeed);
  const hidden = matches.filter((m) => m.day === day).length - list.length;
  const mine = matches.find((m) => isPlayer(m, me.id));
  const busy = matches.some((m) => m.day === day && isPlayer(m, me.id));
  const canJoin = (m: Match) => !isPlayer(m, me.id) && joinBlock(
    m, { id: me.id, elo: me.elo, level: me.elo === null ? null : levelOf(me.elo), gender: me.gender },
    { now, busyThatDay: busy, hasLink: false },
  ) === null;
  // Los propios no cuentan: ya salen en «Tu próximo partido».
  const later = nextDayWith(visible.filter((m) => !isPlayer(m, me.id)).map((m) => m.day), day, today);
  const goLater = later && <Link href={urlFor(later.day, all)} scroll={false} className="boton boton-secundario">Ver {later.name}</Link>;
  const createHref = `/app/partidos/nuevo?dia=${day}`;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-rows-[auto_1fr] lg:grid-cols-[208px_minmax(0,640px)_minmax(0,304px)] lg:gap-8">
      <div className="flex flex-col gap-4 lg:col-start-2 lg:row-start-1">
        {me.elo === null && (
          <Banner tone="aviso">
            <p className="font-semibold">Te falta el nivel para poder jugar.</p>
            <Link href="/nivel" className="enlace inline-flex min-h-12 items-center">Contestar cinco preguntas</Link>
          </Banner>
        )}
        {mine && <div className="lg:hidden"><NextMatch match={mine} today={today} /></div>}
        <h1 className="text-pagina">Partidos</h1>
        <CompetitionsRow deps={deps} />
      </div>

      <div className="min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1">
        <DayNav days={days.map((d) => ({ day: d, count: visible.filter((m) => m.day === d).length, href: urlFor(d, all) }))} selected={day} />
      </div>

      <div className="flex min-w-0 flex-col gap-4 lg:col-start-2 lg:row-start-2">
        <h2 className="sr-only lg:not-sr-only lg:text-seccion">{capital(dayLong(day))}</h2>
        <p className="text-menor text-tinta-suave">
          {now >= bookingOpensAt(day)
            ? 'Las pistas de este día ya se pueden reservar en el Área de Socios.'
            : `La reserva del ${weekdayOf(day)} se abre el ${weekdayOf(addDays(day, -1))} a las 00:00.`}
        </p>
        <SwitchLink href={urlFor(day, !all)} on={!all}>Solo los que puedo jugar</SwitchLink>
        {busy && <Banner>Ya juegas este día, así que no puedes unirte a otro.</Banner>}
        {list.map((m) => <MatchCard key={m.id} match={matchView(m, people, me.id)} canJoin={canJoin(m)} gender={me.gender} />)}
        {list.length === 0 && hidden === 0 && (
          <Empty actions={<><Link href={createHref} className="boton boton-principal">Crear partido</Link>{goLater}</>}>
            Nadie ha creado partido para {day === today ? 'hoy' : `el ${weekdayOf(day)}`}. Crea el primero y compártelo.{later && ` El próximo día con partidos es ${later.name}.`}
          </Empty>
        )}
        {hidden > 0 && (
          <Empty actions={<>
            <Link href={urlFor(day, true)} scroll={false} className="boton boton-secundario">Ver todos</Link>
            {list.length === 0 && <><Link href={createHref} className="boton boton-principal">Crear partido</Link>{goLater}</>}
          </>}>
            {hidden === 1 ? 'Hay 1 partido más, completo o que no encaja contigo.' : `Hay ${hidden} partidos más, completos o que no encajan contigo.`}
          </Empty>
        )}
        <Link href="/app/avisame" className="flex min-h-12 items-center justify-between gap-3 rounded-campo bg-blanco px-4 py-2 font-semibold hover:bg-cielo-suave">
          <span className="min-w-0">{availabilityText(availability)}</span><ChevronRight aria-hidden="true" className="flex-none" />
        </Link>
      </div>

      <aside className="hidden flex-col gap-4 lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:flex" aria-label="Lo tuyo">
        {mine && <NextMatch match={mine} today={today} />}
        {me.elo !== null && <LevelPanel me={{ ...me, elo: me.elo }} />}
      </aside>
    </div>
  );
}
