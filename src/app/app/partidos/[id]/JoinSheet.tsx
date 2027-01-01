'use client';
import { useState } from 'react';
import * as act from '@/app/actions/matches';
import { freeSeatLabel, Pista } from '@/components/match/Pista';
import { Choice } from '@/components/ui/Choice';
import { Confirm } from '@/components/ui/Confirm';
import { partnerSeat, seatFits, SEATS, type Seat } from '@/lib/domain/match';
import type { MatchDetail } from './detail';

type Props = { detail: MatchDetail; open: boolean; seat: Seat; onSeat: (s: Seat) => void; onClose: () => void };
const bare = (s: string) => s.replace(/\.$/, '');

/** Confirma la plaza enseñando dónde queda. De una pareja vacía se ofrece una sola opción: sus dos plazas dan lo mismo. */
export function JoinSheet({ detail: d, seat, onSeat, ...sheet }: Props) {
  const { seats, mixed } = d.view;
  const canTake = (n: Seat) => !seats[n - 1] && !d.kept.includes(n) && (!mixed || seatFits('mixto', n, d.gender));
  const mateOf = (n: Seat) => seats[partnerSeat(n) - 1];
  const free = SEATS.filter(canTake).filter((n, _, all) => n === seat || !all.includes(partnerSeat(n)) || (partnerSeat(n) !== seat && n < partnerSeat(n)));
  const partner = mateOf(seat);
  const [mate, setMate] = useState('');
  // Con el sitio de al lado ocupado no se puede ir en pareja.
  const canPair = !partner && !d.kept.includes(partnerSeat(seat)) && d.mates.length > 0;
  const chosen = canPair ? d.mates.find((m) => m.value === mate) : undefined;
  return (
    <Confirm {...sheet} title="¿Te apuntas?" yes="Unirme" no="Ahora no" action={() => act.joinMatch(d.view.id, seat, d.code, chosen?.value ?? null)}>
      {/* La hoja tapa el resto: si el turno vence con ella abierta, hay que decirlo aquí. */}
      <div role="status" className="font-semibold empty:-mb-4">{d.step.do === 'unirse' && d.step.text}</div>
      <p>
        <span className="inline-block first-letter:uppercase">{d.dayText}</span> a las {d.view.time}
        {partner ? `, con ${partner.name} de pareja.` : chosen ? `. Le guardamos plaza a ${bare(chosen.label)} hasta que conteste.` : '. Aún no tienes pareja.'} Si luego no puedes, date de baja cuanto antes.
      </p>
      {d.pass && <p>{d.pass} Con el enlace que te han pasado puedes entrar igualmente.</p>}
      {d.leavesList && <p className="font-semibold">{d.leavesList}</p>}
      <Pista seats={seats} mixed={mixed} free={(n) => (canTake(n) ? { onPick: () => onSeat(n), chosen: n === seat, label: freeSeatLabel(seats, n, 'Elegir') } : null)} />
      {free.length > 1 && (
        <Choice
          name="plaza" legend="¿Con quién juegas?" value={String(seat)} onChange={(v) => onSeat(Number(v) as Seat)}
          options={free.map((n) => {
            const mate = mateOf(n);
            return { value: String(n), label: mate ? `Con ${bare(mate.name)}` : 'En la pareja vacía', hint: mate ? undefined : 'Tu pareja será quien se apunte después' };
          })}
        />
      )}
      {canPair && (
        <label className="block">
          <span className="mb-1 block font-semibold">¿Vienes con alguien?</span>
          <span className="mb-2 block text-menor text-tinta-suave">Te unes tú y le guardamos la otra plaza un rato.</span>
          <select className="campo" value={chosen?.value ?? ''} onChange={(e) => setMate(e.target.value)}>
            <option value="">Voy sin pareja</option>
            {d.mates.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </label>
      )}
    </Confirm>
  );
}
