'use client';
import { useState } from 'react';
import * as act from '@/app/actions/matches';
import { SocialSheets, type SocialSheet } from './SocialSheets';
import { Choice } from '@/components/ui/Choice';
import { Confirm } from '@/components/ui/Confirm';
import type { RangeKind } from '@/lib/domain/level';
import type { SameKind } from '@/lib/domain/commands';
import { COURTS, seatFits, type Seat } from '@/lib/domain/match';
import { rangeOptions, sameKindOptions } from '../nuevo/CreateForm';
import { BookingSheet } from './BookingSheet';
import { holderText } from './CourtBlock';
import type { MatchDetail } from './detail';

export type SheetName = SocialSheet
  | 'unirse' | 'baja' | 'cancelar' | 'hora' | 'abrir' | 'reservar' | 'pista' | 'sin-pista' | 'quitar-pista' | 'admin-quitar' | 'admin-cancelar';
type Props = { detail: MatchDetail; sheet: SheetName | null; seat: Seat; onSeat: (s: Seat) => void; onOpen: (s: SheetName) => void; onClose: () => void };

const PARTNER = [2, 1, 4, 3] as const;
const bare = (s: string) => s.replace(/\.$/, '');
const holderNote = (d: MatchDetail) =>
  d.court.state === 'reservada' && <p>La reserva sigue {holderText(d)} Se anula por teléfono hasta 8 horas antes.</p>;

function JoinSheet({ detail: d, seat, onSeat, ...sheet }: Omit<Props, 'sheet' | 'onOpen'> & { open: boolean }) {
  const { seats } = d.view;
  const partner = seats[PARTNER[seat - 1] - 1];
  const free = ([1, 2, 3, 4] as const).filter((n) => !seats[n - 1] && (!d.view.mixed || seatFits('mixto', n, d.gender)));
  return (
    <Confirm {...sheet} title="¿Te apuntas?" yes="Unirme" no="Ahora no" action={() => act.joinMatch(d.view.id, seat, d.code)}>
      <p>
        <span className="capitalize">{d.dayText}</span> a las {d.view.time}
        {partner ? `, con ${partner.name} de pareja.` : '. Aún no tienes pareja.'} Si luego no puedes, date de baja cuanto antes.
      </p>
      {d.leavesList && <p className="font-semibold">{d.leavesList}</p>}
      {free.length > 1 && (
        <Choice
          name="plaza" legend="Plaza" value={String(seat)} onChange={(v) => onSeat(Number(v) as Seat)}
          options={free.map((n) => {
            const mate = seats[PARTNER[n - 1] - 1];
            return { value: String(n), label: `Pareja ${n < 3 ? 1 : 2}, plaza ${n}`, hint: mate ? `Con ${bare(mate.name)}` : 'Todavía sin pareja' };
          })}
        />
      )}
    </Confirm>
  );
}

type SheetProps = { detail: MatchDetail; open: boolean; onClose: () => void };

function CourtSheet({ detail: d, ...sheet }: SheetProps) {
  const players = d.view.seats.flatMap((s) => s ?? []);
  const [picked, setPicked] = useState<{ court?: string; holder?: string }>({});
  const court = picked.court ?? (d.court.number ? String(d.court.number) : null);
  const holder = picked.holder ?? d.court.holderId ?? players.find((p) => p.isMe)?.memberId ?? null;
  return (
    <Confirm {...sheet} onClose={() => { setPicked({}); sheet.onClose(); }} title="Apuntar la pista" yes="Guardar pista" no="Ahora no" disabled={!court || !holder} action={() => act.setCourt(d.view.id, Number(court), holder ?? '')}>
      <Choice
        name="numero" legend="¿Qué pista os ha tocado?" columns={4} value={court} onChange={(v) => setPicked((p) => ({ ...p, court: v }))}
        options={COURTS.map((n) => ({ value: String(n), label: <span className="cifras">{n}</span> }))}
      />
      {d.otherCourts.length > 0 && <p className="text-menor">Ya apuntadas en otro partido a esta hora: {d.otherCourts.join(', ')}.</p>}
      <Choice
        name="titular" legend="¿A nombre de quién está?" value={holder} onChange={(v) => setPicked((p) => ({ ...p, holder: v }))}
        options={players.map((p) => ({ value: p.memberId, label: p.isMe ? 'Tú' : p.name }))}
      />
    </Confirm>
  );
}

function TimeSheet({ detail: d, ...sheet }: SheetProps) {
  const [time, setTime] = useState<string | null>(null);
  return (
    <Confirm {...sheet} onClose={() => { setTime(null); sheet.onClose(); }} title="Cambiar la hora" yes="Cambiar la hora" no="Dejarla como está" disabled={!time} action={() => act.changeTime(d.view.id, time ?? '')}>
      {d.hours.length === 0 ? <p>No quedan más horas ese día.</p> : (
        <>
          <p>Avisaremos a los demás. Conservan su plaza y, si no les viene bien, pueden darse de baja.</p>
          <Choice
            name="nueva-hora" legend="Nueva hora" hideLegend columns={4} value={time} onChange={setTime}
            options={d.hours.map((h) => ({ value: h, label: <span className="cifras">{h}</span> }))}
          />
        </>
      )}
    </Confirm>
  );
}

function OpenSheet({ detail: d, elo, ...sheet }: SheetProps & { elo: number }) {
  const [range, setRange] = useState<RangeKind>('parecido');
  const [kind, setKind] = useState<SameKind>('todos');
  const kinds = sameKindOptions(d.gender);
  return (
    <Confirm {...sheet} title="Abrir a todos los socios" yes="Abrir partido" no="Dejarlo privado" action={() => act.openToAll(d.view.id, range, kind)}>
      <Choice<RangeKind> name="rango" legend="Nivel" value={range} onChange={setRange} options={rangeOptions(elo)} />
      {kinds.length > 1 && <Choice<SameKind> name="tipo" legend="Tipo" columns={2} value={kind} onChange={setKind} options={kinds} />}
      <p>Lo verán todos los socios. No podrás volver a hacerlo privado.</p>
    </Confirm>
  );
}

function RemoveSheet({ detail: d, ...sheet }: SheetProps) {
  const [target, setTarget] = useState<string | null>(null);
  return (
    <Confirm
      {...sheet} onClose={() => { setTarget(null); sheet.onClose(); }} title="Quitar jugador" yes="Quitar jugador" no="No quitar a nadie" danger disabled={!target}
      reasonHint="Lo leerá la persona." action={(reason) => act.adminRemove(d.view.id, target ?? '', reason)}
    >
      <Choice
        name="quien" legend="¿A quién?" value={target} onChange={setTarget}
        options={d.view.seats.flatMap((s) => (s ? [{ value: s.memberId, label: s.isMe ? 'Tú' : s.name }] : []))}
      />
    </Confirm>
  );
}

export function MatchSheets({ detail: d, sheet, seat, onSeat, onOpen, onClose }: Props) {
  const on = (name: SheetName) => ({ open: sheet === name, onClose });
  const { id } = d.view;
  return (
    <>
      <JoinSheet detail={d} seat={seat} onSeat={onSeat} {...on('unirse')} />
      <SocialSheets detail={d} sheet={sheet} onClose={onClose} />
      <BookingSheet detail={d} {...on('reservar')} onLeave={() => onOpen('pista')} />
      <CourtSheet detail={d} {...on('pista')} />
      <TimeSheet detail={d} {...on('hora')} />
      {d.elo !== null && <OpenSheet detail={d} elo={d.elo} {...on('abrir')} />}
      {d.isAdmin && <RemoveSheet detail={d} {...on('admin-quitar')} />}
      <Confirm {...on('sin-pista')} title="¿No hay pista?" yes="No hay pista" no="Seguir buscando" action={() => act.noCourt(id)}>
        <p>Avisaremos a los demás. El organizador podrá cambiar la hora o cancelar. Si consigues una después, apúntala.</p>
      </Confirm>
      <Confirm {...on('quitar-pista')} title="¿Quitas la pista?" yes="Quitar pista" no="Dejarla" danger action={() => act.clearCourt(id)}>
        <p>Avisaremos a los demás de que el partido vuelve a estar sin pista.</p>
        {holderNote(d)}
      </Confirm>
      <Confirm {...on('baja')} title="¿Te das de baja?" yes="Darme de baja" no="Seguir en el partido" danger action={() => act.leaveMatch(id)}>
        <p>{d.fixture ? 'Se cancela esta fecha para los cuatro y tendréis que buscar otra.' : 'Avisaremos a los demás y tu plaza quedará libre.'}</p>
        {d.court.holderIsMe && <p>La reserva está a tu nombre: habla con ellos o anúlala por teléfono hasta 8 horas antes.</p>}
      </Confirm>
      <Confirm
        {...on('cancelar')} title={d.fixture ? '¿Cancelas esta fecha?' : '¿Cancelas el partido?'} yes={d.fixture ? 'Cancelar fecha' : 'Cancelar partido'}
        no="No cancelar" danger action={() => act.cancelMatch(id)}
      >
        <p>{d.fixture ? 'Avisaremos a los demás y tendréis que buscar otra fecha.' : 'Avisaremos a los demás. No se puede deshacer.'}</p>
        {holderNote(d)}
      </Confirm>
      <Confirm
        {...on('admin-cancelar')} title="¿Cancelas el partido?" yes="Cancelar partido" no="No cancelar" danger
        reasonHint="Lo leerán los jugadores." action={(reason) => act.adminCancel(id, reason)}
      >
        <p>Avisaremos a los jugadores. No se puede deshacer.</p>
        {holderNote(d)}
      </Confirm>
    </>
  );
}
