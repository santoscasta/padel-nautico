'use client';
import { useEffect, useRef, useState } from 'react';
import { arrangeSeats } from '@/app/actions/matches';
import { Pista } from '@/components/match/Pista';
import { Confirm } from '@/components/ui/Confirm';
import { pairsFit, type Seat } from '@/lib/domain/match';
import type { SeatView } from '@/lib/view/match-view';
import type { MatchDetail } from './detail';

type Props = { detail: MatchDetail; open: boolean; onClose: () => void };
type Seats = ReadonlyArray<SeatView | null>;
/** `base`: las posiciones de las que se partió. Si alguien las cambia, el borrador ya no vale. */
type Draft = Readonly<{ base: string; seats: Seats; from: Seat | null; said: string }>;

/** Mirando a la red: las plazas 1 y 4 quedan a la izquierda de su campo, y las 2 y 3, a la derecha. */
const SIDE = { 1: 'revés', 2: 'derecha', 3: 'derecha', 4: 'revés' } as const;

const idsOf = (seats: Seats): ReadonlyArray<string | null> => seats.map((s) => s?.memberId ?? null);
const nameOf = (s: SeatView | null): string => (s ? (s.isMe ? 'Tú' : s.name.replace(/\.$/, '')) : 'Libre');
/** Cada ficha lleva su plaza: al cambiarla de sitio, cambia también. */
const swap = (seats: Seats, a: Seat, b: Seat): Seats => seats.map((s, i) => {
  const n = (i + 1) as Seat;
  const moved = n === a ? seats[b - 1] : n === b ? seats[a - 1] : s;
  return moved && { ...moved, seat: n };
});
const pairText = (seats: Seats, [a, b]: readonly [Seat, Seat]): string =>
  [a, b].map((n) => `${nameOf(seats[n - 1])} (${SIDE[n]})`).join(' y ');

/** Se pulsa a una persona y después el sitio al que va: quien esté allí ocupa el suyo. */
export function PositionsSheet({ detail: d, open, onClose }: Props) {
  const base = idsOf(d.view.seats).join();
  const [stored, setDraft] = useState<Draft | null>(null);
  const draft: Draft = stored?.base === base ? stored : { base, seats: d.view.seats, from: null, said: '' };
  const { seats, from, said } = draft;
  const court = useRef<HTMLDivElement>(null);
  const landed = useRef<Seat | null>(null);
  // Al mover a alguien a una plaza libre, su botón se sustituye por otro: el foco pasa al nuevo.
  useEffect(() => {
    if (landed.current) court.current?.querySelector<HTMLElement>(`[data-plaza="${landed.current}"]`)?.focus();
    landed.current = null;
  }, [seats]);
  const close = () => { setDraft(null); onClose(); };

  const pick = (n: Seat) => {
    if (from === null || from === n) {
      setDraft({ ...draft, from: from === n ? null : n, said: '' });
      return;
    }
    landed.current = n;
    setDraft({ ...draft, seats: swap(seats, from, n), from: null, said: 'Cambio hecho.' });
  };
  const action = (n: Seat) => {
    const isTarget = from !== null && from !== n;
    if (!isTarget && !seats[n - 1]) return null;
    const where = `${nameOf(seats[n - 1])}, plaza ${n}, ${SIDE[n]}`;
    return { onPick: () => pick(n), chosen: from === n, label: isTarget ? `${where}: cambiar por ${nameOf(seats[from - 1])}` : `${where}: mover` };
  };
  const isSame = idsOf(seats).join() === base;
  const fits = !d.view.mixed || pairsFit('mixto', seats.map((s) => s && (d.genders[s.memberId] ?? 'nd')));
  const hint = from ? `Ahora pulsa el sitio al que va ${seats[from - 1]?.isMe ? 'tu ficha' : nameOf(seats[from - 1])}.` : 'Pulsa a quien quieras mover.';

  return (
    <Confirm
      open={open} onClose={close} title="Cambiar las posiciones" yes="Guardar posiciones" no="Dejarlas como están" disabled={isSame || !fits || from !== null}
      action={() => arrangeSeats(d.view.id, idsOf(seats), idsOf(d.view.seats))}
    >
      <p role="status">{said} {hint}{!fits && ' En un mixto, cada pareja es de una mujer y un hombre.'}</p>
      <div ref={court}><Pista seats={seats} free={action} taken={action} /></div>
      <p>{pairText(seats, [1, 2])}, contra {pairText(seats, [4, 3])}.</p>
      <p className="text-menor text-tinta-suave">Si cambian las parejas, avisamos a los demás. Para el nivel cuentan las parejas con las que se apunte el resultado.</p>
    </Confirm>
  );
}
