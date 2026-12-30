'use client';
import { useState, type ReactNode } from 'react';
import { Lock } from 'lucide-react';
import { moveSeat } from '@/app/actions/matches';
import { NotPlayed } from '@/components/competition/FixtureAnswer';
import { freeSeatLabel, Pista } from '@/components/match/Pista';
import { CourtLine } from '@/components/match/CourtLine';
import { factsOf } from '@/lib/view/facts';
import { Tag } from '@/components/match/Tag';
import { ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';
import { seatFits, SEATS, type Seat } from '@/lib/domain/match';
import { CourtBlock } from './CourtBlock';
import type { MatchDetail } from './detail';
import { MainAction } from './MainAction';
import { MatchSheets, type SheetName } from './MatchSheets';
import { MoreActions } from './MoreActions';

type Props = { detail: MatchDetail; title: string; initialSeat: Seat | null; children: ReactNode };

export function MatchPanel({ detail: d, title, initialSeat, children }: Props) {
  // Quien viene de «Unirme» ya ha elegido plaza: solo le falta confirmar.
  const [sheet, setSheet] = useState<SheetName | null>(initialSeat && d.step.do === 'unirse' ? 'unirse' : null);
  const [seat, setSeat] = useState<Seat | null>(initialSeat);
  const { run, pending, error } = useAct();
  const { view: m } = d;
  const canTake = (n: Seat) => !m.seats[n - 1] && (!m.mixed || seatFits('mixto', n, d.gender));
  const chosen = seat && canTake(seat) ? seat : SEATS.find(canTake) ?? 1;
  // En un cruce cada uno tiene su sitio.
  const canPick = !d.fixture
    && (['unirse', 'turno'].includes(d.step.do) || (d.step.do === 'invitado' && !d.step.block) || (d.editable && d.isPlayer));

  const pick = (n: Seat) => {
    if (d.isPlayer) {
      if (!pending) run(() => moveSeat(m.id, n));
      return;
    }
    setSeat(n);
    setSheet('unirse');
  };
  const facts = [m.range, ...factsOf(m), d.organizer && `Organiza ${d.isOrganizer ? 'tú' : d.organizer}`].filter(Boolean).join(' · ');

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)] lg:gap-10">
      <div className="flex min-w-0 flex-col gap-5">
        <header className="flex flex-col gap-2">
          <h1 className="text-pagina">{title}</h1>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="cifras text-hora">{m.time}–{m.end}</p>
            <Tag tag={d.tag} />
          </div>
          <p className="flex flex-wrap items-center gap-x-3 text-tinta-suave">
            {m.visibility === 'privado' && <span className="inline-flex items-center gap-1"><Lock aria-hidden="true" size={18} />Privado</span>}
            {d.fixture && <strong className="text-tinta">{d.fixture}</strong>}
            <span>{facts}</span>
            {m.court && <CourtLine court={m.court} />}
          </p>
        </header>
        {/* Quien tiene que contestar a una fecha ve primero la pregunta. */}
        {d.mustAnswer && <MainAction detail={d} open={setSheet} />}
        <Pista
          big linkPlayers seats={m.seats} mixed={m.mixed} justJoined={d.justJoined}
          free={canPick ? (n) => (canTake(n) ? {
            onPick: () => pick(n), chosen: !d.isPlayer && seat === n,
            label: freeSeatLabel(m.seats, n, d.isPlayer ? 'Pasarme a' : 'Unirme en'),
          } : null) : undefined}
        />
        {canPick && d.isPlayer && SEATS.some(canTake) && <p className="text-menor text-tinta-suave">Para cambiar de plaza, pulsa una libre.</p>}
        {m.friendly && d.isPlayer && <p className="text-menor text-tinta-suave">Es amistoso: si apuntáis el resultado, no mueve el nivel.</p>}
        {m.seats.some((s) => s?.provisional) && <p className="text-menor text-tinta-suave">≈ Nivel provisional: lleva menos de 10 partidos.</p>}
        {d.waiting && <p className="font-semibold">{d.waiting}</p>}
        {d.invited && <p>{d.invited}</p>}
        <ErrorText>{error}</ErrorText>
        {children}
      </div>

      <div className="flex min-w-0 flex-col gap-6 lg:sticky lg:top-24">
        {!d.mustAnswer && <MainAction detail={d} open={setSheet} />}
        {d.fixture && d.isPlayer && d.status === 'por_resultado' && <NotPlayed matchId={m.id} />}
        {d.isPlayer && d.editable && <CourtBlock detail={d} open={setSheet} />}
        <MoreActions detail={d} open={setSheet} />
      </div>
      <MatchSheets detail={d} sheet={sheet} seat={chosen} onSeat={setSeat} onOpen={setSheet} onClose={() => setSheet(null)} />
    </div>
  );
}
