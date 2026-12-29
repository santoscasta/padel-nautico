import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { notFound } from 'next/navigation';
import { awaiting, isPlayer, resultClosesAt, resultOpensAt, SEATS, slotAt, teamsFromSeats, type Match } from '@/lib/domain/match';
import { clockOf, dayShort, momentText } from '@/lib/domain/time';
import { freshDeps, peopleIn } from '@/lib/queries';
import { requireActive } from '@/lib/session';
import { seatView } from '@/lib/view/match-view';
import { ResultForm } from './ResultForm';

export const metadata: Metadata = { title: 'Resultado' };

function whyNot(m: Match, me: string, now: number): string | null {
  if (m.status === 'por_resultado') {
    return now < resultOpensAt(m) ? `Podrás apuntar el resultado a partir de las ${clockOf(resultOpensAt(m))}.` : null;
  }
  if (m.status === 'propuesto' && awaiting(m)?.ids.includes(me)) return null;
  if (m.status === 'sin_resultado') return `El plazo para apuntar el resultado terminó el ${momentText(resultClosesAt(m))}.`;
  if (m.status === 'programado' || m.status === 'cancelado') return 'Este partido no admite resultado.';
  return 'Otro jugador ya ha apuntado el resultado.';
}

export default async function ResultPage({ params }: PageProps<'/app/partidos/[id]/resultado'>) {
  const { member: me } = await requireActive();
  const { id } = await params;
  const { store, now } = await freshDeps();
  const match = /^[0-9a-f-]{36}$/i.test(id) ? await store.getMatch(id) : null;
  if (!match || !isPlayer(match, me.id)) notFound();

  const reason = whyNot(match, me.id, now());
  const teams = match.fixture?.teams ?? match.proposal?.teams ?? teamsFromSeats(match);
  const people = await peopleIn(store, [match]);
  const counter = match.status === 'propuesto';
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <Link href={`/app/partidos/${id}`} className="enlace -mb-3 inline-flex min-h-12 items-center gap-1 self-start"><ChevronLeft aria-hidden="true" size={20} />Partido</Link>
      <h1 className="text-pagina">{counter ? '¿Cuál fue el resultado?' : `Resultado del ${dayShort(match.day)}`}</h1>
      {match.fixture && <p className="-mt-3 font-semibold">{match.fixture.title}</p>}
      {reason || !teams ? (
        <>
          <p>{reason ?? 'Este partido no admite resultado.'}</p>
          <Link href={`/app/partidos/${id}`} className="boton boton-principal self-start">Verlo</Link>
        </>
      ) : (
        <ResultForm
          matchId={id} me={me.id} teams={teams} sets={match.proposal?.sets ?? null} counter={counter} friendly={match.friendly} fixture={match.fixture && { decisive: match.fixture.decisive }}
          players={SEATS.flatMap((s) => {
            const slot = slotAt(match, s);
            return slot ? [seatView(people.get(slot.memberId), slot.memberId, s, me.id, true)] : [];
          })}
        />
      )}
    </div>
  );
}
