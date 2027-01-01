import type { Metadata } from 'next';
import Link from 'next/link';
import { Empty } from '@/components/ui/Notice';
import { dayToCreate } from '@/lib/view/create-day';
import { hasLead } from '@/lib/domain/commands';
import { addDays, BOOKING_REMINDER_MS, bookingOpensAt, dayOf, MAX_DAYS_AHEAD, momentText, weekdayOf, type Day } from '@/lib/domain/time';
import { freshDeps } from '@/lib/queries';
import { requireActive } from '@/lib/session';
import { waiterOf } from '@/lib/domain/waitlist';
import type { Member } from '@/lib/store/types';
import { leavesText, levelHint, playedHint } from '@/lib/view/text';
import { kindFits, type MatchKind } from '@/lib/domain/match';
import { seatView } from '@/lib/view/match-view';
import { shortName } from '@/lib/service/deps';
import { canRepeat, invitablePeople, repeatInvitees } from '@/lib/service/seats';
import { redirect } from 'next/navigation';
import { CreateForm } from './CreateForm';
import type { Companion, DayChoice, Repeat } from './types';

export const metadata: Metadata = { title: 'Crear partido' };

function opensText(day: Day, now: number): string | null {
  const opens = bookingOpensAt(day);
  if (now >= opens) return null;
  // El recordatorio sale a las 20:00: si ya ha pasado, no se promete.
  return now < opens - BOOKING_REMINDER_MS
    ? `La reserva se abre el ${momentText(opens)}. Te lo recordaremos.`
    : 'La reserva se abre esta noche a las 00:00.';
}

const KINDS: ReadonlyArray<MatchKind> = ['todos', 'femenino', 'masculino', 'mixto'];
const choiceOf = (p: Member, hint: string | undefined): Companion =>
  ({ id: p.id, name: shortName(p), hint, elo: p.elo, kinds: KINDS.filter((k) => kindFits(k, p.gender)) });

const WEEK = 7;
/** El próximo mismo día de la semana, desde mañana. */
function sameWeekday(source: Day, today: Day): Day {
  const days = Array.from({ length: WEEK }, (_, i) => addDays(today, i + 1));
  return days.find((d) => weekdayOf(d) === weekdayOf(source)) ?? days[0];
}

async function repeatOf(deps: Awaited<ReturnType<typeof freshDeps>>, me: string, id: unknown): Promise<(Repeat & { day: Day }) | null> {
  if (typeof id !== 'string') return null;
  const source = await deps.store.getMatch(id);
  if (!source || !canRepeat(source, me)) return null;
  const live = await deps.store.social.repeatOf(id);
  if (live) redirect(`/app/partidos/${live.id}`);
  const invitees = await repeatInvitees(deps, me, id);
  return { id, friendly: source.friendly, time: source.time, day: sameWeekday(source.day, dayOf(deps.now())), names: invitees.map(shortName), missing: 3 - invitees.length };
}

export default async function NewMatchPage({ searchParams }: PageProps<'/app/partidos/nuevo'>) {
  const { member: me } = await requireActive();
  const { dia, repetir } = await searchParams;
  const deps = await freshDeps();
  const { store, now: clock } = deps;
  const repeat = await repeatOf(deps, me.id, repetir);
  const { companions, partners } = repeat ? { companions: [], partners: [] } : await invitablePeople(deps, me.id);
  const now = clock();
  const today = dayOf(now);
  const [hours, mine, hopeful] = await Promise.all([store.getHours(), store.listForMember(me.id), store.social.hopefulFor(me.id)]);
  const days = await Promise.all(Array.from({ length: MAX_DAYS_AHEAD + 1 }, async (_, i): Promise<DayChoice> => {
    const day = addDays(today, i);
    const taken = await store.courtsTaken(day);
    return {
      day,
      busy: mine.some((m) => m.day === day),
      hours: hours.filter((h) => hasLead(day, h, now)).map((time) => ({ time, courts: taken[time] ?? [] })),
      leaves: leavesText(hopeful.filter((m) => m.day === day && waiterOf(m, me.id)).map((m) => m.time)),
      opens: opensText(day, now),
    };
  }));

  const { day: initialDay, gone } = dayToCreate(days, repeat?.day ?? dia);

  return (
    <div className="mx-auto max-w-xl lg:max-w-none">
      <h1 className="mb-5 text-pagina">{repeat ? 'Repetir partido' : 'Crear partido'}</h1>
      {me.elo === null ? (
        <Empty actions={<Link href="/nivel" className="boton boton-principal">Contestar cinco preguntas</Link>}>
          Antes de jugar, contesta cinco preguntas para saber tu nivel.
        </Empty>
      ) : (
        <CreateForm
          repeat={repeat} companions={[...companions.map((p) => choiceOf(p, levelHint(p))), ...partners.map((p) => choiceOf(p, playedHint(p)))]}
          days={days} initialDay={initialDay} gone={gone} elo={me.elo} gender={me.gender}
          me={seatView(me, me.id, 1, me.id, false)}
        />
      )}
    </div>
  );
}
