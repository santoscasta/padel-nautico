'use client';
import { useState, type FormEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import { createMatch } from '@/app/actions/matches';
import { Checks } from '@/components/ui/Checks';
import { Choice } from '@/components/ui/Choice';
import { Banner } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';
import { inRange, rangeAround, type RangeKind } from '@/lib/domain/level';
import { COURTS, kindText, rangeText, SEATS, seatFits, type Gender, type MatchKind, type Visibility } from '@/lib/domain/match';
import { MATCH_MINUTES, plusMinutes } from '@/lib/domain/time';
import type { SeatView } from '@/lib/view/match-view';
import { joinNames } from '@/lib/view/text';
import { kindOptions, rangeOptions } from './options';
import { Review } from './Review';
import type { Companion, DayChoice, Repeat } from './types';
import { When } from './When';

type Props = {
  companions: ReadonlyArray<Companion>; repeat: Repeat | null; days: ReadonlyArray<DayChoice>; initialDay: string; gone: string | null;
  elo: number; gender: Gender; me: SeatView;
};

const MISSING = [
  null, 'Uno de los cuatro ya no puede jugar. Quedará una plaza libre.', 'Dos de los cuatro ya no pueden jugar. Quedarán dos plazas libres.',
  'Tres de los cuatro ya no pueden jugar. Quedarán tres plazas libres.',
] as const;

function RepeatNote({ repeat }: { repeat: Repeat }) {
  return (
    <>
      {repeat.names.length > 0 && <p>Invitaremos a {joinNames(repeat.names)} {repeat.names.length > 1 ? 'Entrarán cuando acepten.' : 'Entrará cuando acepte.'}</p>}
      {MISSING[repeat.missing] && <Banner tone="aviso">{MISSING[repeat.missing]}</Banner>}
    </>
  );
}

function InviteFold({ options, value, onChange }: { options: ReadonlyArray<Companion>; value: ReadonlyArray<string>; onChange: (v: ReadonlyArray<string>) => void }) {
  return (
    <details className="plegado">
      <summary className="flex min-h-12 items-center justify-between gap-3 font-semibold">
        <span>Invitar a compañeros <span className="font-normal text-tinta-suave">{value.length > 0 ? `(${value.length})` : '(opcional)'}</span></span><ChevronDown aria-hidden="true" />
      </summary>
      <div className="flex flex-col gap-3 pt-3">
        <p>Entran los primeros que acepten.</p>
        {options.length === 0
          ? <p className="text-tinta-suave">Ninguno de tus compañeros encaja con este nivel y tipo.</p>
          : <Checks name="invitar" legend="Compañeros" hideLegend value={value} onChange={onChange} options={options.map((c) => ({ value: c.id, label: c.name, hint: c.hint }))} />}
      </div>
    </details>
  );
}

export function CreateForm({ companions, repeat, days, initialDay, gone, elo, gender, me }: Props) {
  const [day, setDay] = useState(initialDay);
  const [movedDay, setMovedDay] = useState(false);
  const [time, setTime] = useState<string | null>(repeat?.time ?? null);
  const [visibility, setVisibility] = useState<Visibility>(repeat ? 'privado' : 'abierto');
  const [picked, setPicked] = useState<ReadonlyArray<string>>([]);
  const [range, setRange] = useState<RangeKind>('parecido');
  const [kind, setKind] = useState<MatchKind>('todos');
  const [friendly, setFriendly] = useState(repeat?.friendly ?? false);
  const [hasCourt, setHasCourt] = useState(false);
  const [court, setCourt] = useState<number | null>(null);
  const [tried, setTried] = useState(false);
  const { run, pending, error } = useAct();

  const choice = days.find((d) => d.day === day) ?? days[0];
  const hour = choice.hours.find((h) => h.time === time && h.courts.length < COURTS.length) ?? null;
  const open = visibility === 'abierto';
  const span = rangeAround(elo, range);
  const fitting = companions.filter((c) => !open || (c.elo !== null && inRange(c.elo, span) && c.kinds.includes(kind)));
  const invited = fitting.filter((c) => picked.includes(c.id));
  const wantsCourt = hasCourt && !choice.opens;
  const kinds = kindOptions(gender);
  const mixed = open && kind === 'mixto';
  const mySeat = mixed ? SEATS.find((s) => seatFits('mixto', s, gender)) ?? 1 : 1;
  const counts = friendly ? 'Amistoso: no cuenta para el nivel' : 'Cuenta para el nivel';
  const missingCourt = tried && wantsCourt && !court ? 'Elige el número de pista.' : null;
  const button = repeat ? 'Crear e invitar' : open ? 'Publicar partido' : 'Crear partido privado';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    const focus = (name: string) => document.querySelector<HTMLElement>(`input[name="${name}"]:not(:disabled)`)?.focus();
    if (!hour) return focus('hora');
    if (wantsCourt && !court) return focus('pista');
    if (choice.busy) return;
    run(() => createMatch({
      day, time: hour.time, visibility, range, kind, friendly, court: wantsCourt ? court : null,
      repeatOf: repeat?.id, invite: repeat ? undefined : invited.map((c) => c.id),
    }));
  };

  return (
    <form onSubmit={submit} noValidate className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-12">
      <div className="flex min-w-0 flex-col gap-7">
        <When
          days={days} choice={choice} gone={movedDay ? null : gone} time={hour?.time ?? null} onTime={setTime} error={tried && !hour ? 'Elige una hora.' : null}
          onDay={(d) => { setDay(d); setMovedDay(true); setCourt(null); }}
        />

        <section id="con-quien" className="grupo" aria-labelledby="titulo-con-quien">
          <h2 id="titulo-con-quien" className="text-hora">Con quién</h2>
          {repeat ? <RepeatNote repeat={repeat} /> : (
            <Choice<Visibility>
              name="visibilidad" legend="Quién puede verlo" columns={2} value={visibility} onChange={setVisibility}
              options={[
                { value: 'abierto', label: 'Abierto', hint: 'Todos los socios' }, { value: 'privado', label: 'Privado', hint: 'Quien tenga el enlace' },
              ]}
            />
          )}
          {open && <Choice<RangeKind> name="nivel" legend="Nivel" columns={3} value={range} onChange={setRange} options={rangeOptions(elo)} />}
          {!repeat && companions.length > 0 && <InviteFold options={fitting} value={invited.map((c) => c.id)} onChange={setPicked} />}
        </section>

        <section id="caracteristicas" className="grupo" aria-labelledby="titulo-caracteristicas">
          <h2 id="titulo-caracteristicas" className="text-hora">Características</h2>
          <details className="plegado">
            <summary className="flex min-h-12 items-center justify-between gap-3">
              <span><strong className="block">Tipo de partido</strong><span className="text-tinta-suave">{[open && kinds.length > 1 && kindText[kind], friendly ? 'Amistoso' : 'Cuenta para el nivel'].filter(Boolean).join(' · ')}</span></span>
              <ChevronDown aria-hidden="true" />
            </summary>
            <div className="flex flex-col gap-5 pt-4">
              {open && kinds.length > 1 && (
                <div>
                  <Choice<MatchKind> name="tipo" legend="Quién juega" columns={kinds.length === 3 ? 3 : 2} value={kind} onChange={setKind} options={kinds} />
                  {mixed && <p className="mt-2 text-menor text-tinta-suave">Cada pareja, una mujer y un hombre.</p>}
                </div>
              )}
              <Choice
                name="cuenta" legend="¿Cuenta para el nivel?" value={friendly ? 'amistoso' : 'cuenta'} onChange={(v) => setFriendly(v === 'amistoso')}
                options={[
                  { value: 'cuenta', label: 'Sí', hint: 'El resultado mueve el nivel de los cuatro.' },
                  { value: 'amistoso', label: 'No, es amistoso', hint: 'Podéis apuntar el resultado, pero el nivel no cambia.' },
                ]}
              />
            </div>
          </details>
          {!choice.opens && (
            <Choice
              name="tiene-pista" legend="¿Tienes ya la pista?" columns={2} value={hasCourt ? 'si' : 'no'} onChange={(v) => setHasCourt(v === 'si')}
              options={[{ value: 'no', label: 'Todavía no' }, { value: 'si', label: 'Sí' }]}
            />
          )}
          {wantsCourt && (
            <Choice
              name="pista" legend="Número de pista" columns={4} value={court ? String(court) : null} onChange={(v) => setCourt(Number(v))} error={missingCourt}
              options={COURTS.map((n) => ({ value: String(n), label: `Pista ${n}`, disabled: hour?.courts.includes(n) }))}
            />
          )}
        </section>
      </div>

      <Review
        day={day} hours={hour ? `${hour.time} - ${plusMinutes(hour.time, MATCH_MINUTES)}` : null} missing={tried} opens={choice.opens} counts={counts} court={wantsCourt ? court : null} mixed={mixed}
        who={[open ? 'Partido abierto' : 'Partido privado', ...(open ? [rangeText(span), kind === 'todos' ? '' : kindText[kind]] : [])].filter(Boolean)}
        seats={SEATS.map((s) => (s === mySeat ? me : null))}
        invited={repeat?.names.length ? `Invitas a ${joinNames(repeat.names)}` : invited.length > 0 ? `Invitas a ${joinNames(invited.map((c) => c.name))}` : null}
        leaves={choice.busy ? null : choice.leaves} error={error} disabled={pending || choice.busy || choice.hours.length === 0} button={pending ? 'Creando…' : button}
      />
    </form>
  );
}
