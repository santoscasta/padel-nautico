import type { Metadata } from 'next';
import Link from 'next/link';
import { Empty } from '@/components/ui/Notice';
import { hasLead } from '@/lib/domain/commands';
import { addDays, BOOKING_REMINDER_MS, bookingOpensAt, dayOf, MAX_DAYS_AHEAD, momentText, type Day } from '@/lib/domain/time';
import { freshDeps } from '@/lib/queries';
import { requireActive } from '@/lib/session';
import { seatView } from '@/lib/view/match-view';
import { CreateForm, type DayChoice } from './CreateForm';

export const metadata: Metadata = { title: 'Crear partido' };

function opensText(day: Day, now: number): string | null {
  const opens = bookingOpensAt(day);
  if (now >= opens) return null;
  // El recordatorio sale a las 20:00: si ya ha pasado, no se promete.
  return now < opens - BOOKING_REMINDER_MS
    ? `La reserva se abre el ${momentText(opens)}. Te lo recordaremos.`
    : 'La reserva se abre esta noche a las 00:00.';
}

export default async function NewMatchPage({ searchParams }: PageProps<'/app/partidos/nuevo'>) {
  const { member: me } = await requireActive();
  const { dia } = await searchParams;
  const { store, now: clock } = await freshDeps();
  const now = clock();
  const today = dayOf(now);
  const [hours, mine] = await Promise.all([store.getHours(), store.listForMember(me.id)]);
  const days = await Promise.all(Array.from({ length: MAX_DAYS_AHEAD + 1 }, async (_, i): Promise<DayChoice> => {
    const day = addDays(today, i);
    const taken = await store.courtsTaken(day);
    return {
      day,
      busy: mine.some((m) => m.day === day),
      hours: hours.filter((h) => hasLead(day, h, now)).map((time) => ({ time, courts: taken[time] ?? [] })),
      opens: opensText(day, now),
    };
  }));

  return (
    <div className="mx-auto max-w-xl lg:max-w-none">
      <h1 className="mb-6 text-pagina">Crear partido</h1>
      {me.elo === null ? (
        <Empty actions={<Link href="/nivel" className="boton boton-principal">Contestar cinco preguntas</Link>}>
          Antes de jugar, contesta cinco preguntas para saber tu nivel.
        </Empty>
      ) : (
        <CreateForm
          days={days} initialDay={days.find((d) => d.day === dia)?.day ?? today} elo={me.elo} gender={me.gender}
          me={seatView(me, me.id, 1, me.id, false)}
        />
      )}
    </div>
  );
}
