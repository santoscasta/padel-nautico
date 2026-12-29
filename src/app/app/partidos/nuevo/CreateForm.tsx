'use client';
import { useState, type FormEvent } from 'react';
import { createMatch } from '@/app/actions/matches';
import { ChevronDown } from 'lucide-react';
import { Checks } from '@/components/ui/Checks';
import { DayFace } from '@/components/match/DayNav';
import { MatchCard } from '@/components/match/MatchCard';
import { Choice } from '@/components/ui/Choice';
import { Banner, ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';
import { joinNames } from '@/lib/view/text';
import { formatTenths, inRange, rangeAround, type RangeKind } from '@/lib/domain/level';
import type { SameKind } from '@/lib/domain/commands';
import { COURTS, kindText, rangeText, SEATS, seatFits, type Gender, type MatchKind, type Visibility } from '@/lib/domain/match';
import { capital, dayLong, dayShort, plusMinutes, MATCH_MINUTES } from '@/lib/domain/time';
import type { SeatView } from '@/lib/view/match-view';

export type DayChoice = Readonly<{
  day: string;
  busy: boolean;
  hours: ReadonlyArray<Readonly<{ time: string; courts: ReadonlyArray<number> }>>;
  /** Listas de espera que se dejan al crear ese día. */
  leaves: string | null;
  /** Frase que dice cuándo se abre la reserva, o null si ya está abierta. */
  opens: string | null;
}>;
/** `kinds`: en qué tipos de partido encaja. El género no sale del servidor. */
export type Companion = Readonly<{ id: string; name: string; hint?: string; elo: number | null; kinds: ReadonlyArray<MatchKind> }>;
export type Repeat = Readonly<{ id: string; friendly: boolean; time: string; names: ReadonlyArray<string>; missing: number }>;
type Props = { companions: ReadonlyArray<Companion>; repeat: Repeat | null; days: ReadonlyArray<DayChoice>; initialDay: string; elo: number; gender: Gender; me: SeatView };

export function rangeOptions(elo: number) {
  const span = (kind: RangeKind) => {
    const r = rangeAround(elo, kind);
    return `De ${formatTenths(r.min)} a ${formatTenths(r.max)}`;
  };
  return [
    { value: 'parecido', label: 'Parecido al tuyo', hint: span('parecido') },
    { value: 'amplio', label: 'Amplio', hint: span('amplio') },
    { value: 'cualquiera', label: 'Cualquiera', hint: span('cualquiera') },
  ] as const;
}
type KindOption<K extends MatchKind> = Readonly<{ value: K; label: string }>;
export function sameKindOptions(gender: Gender): ReadonlyArray<KindOption<SameKind>> {
  const own: ReadonlyArray<SameKind> = gender === 'mujer' ? ['femenino'] : gender === 'hombre' ? ['masculino'] : [];
  return (['todos', ...own] as const).map((value) => ({ value, label: kindText[value] }));
}
const kindOptions = (gender: Gender): ReadonlyArray<KindOption<MatchKind>> =>
  (gender === 'nd' ? sameKindOptions(gender) : [...sameKindOptions(gender), { value: 'mixto', label: kindText.mixto }]);

const MISSING = [
  null, 'Uno de los cuatro ya no puede jugar. Quedará una plaza libre.', 'Dos de los cuatro ya no pueden jugar. Quedarán dos plazas libres.',
  'Tres de los cuatro ya no pueden jugar. Quedarán tres plazas libres.',
] as const;

function RepeatNote({ repeat }: { repeat: Repeat }) {
  return (
    <div className="flex flex-col gap-2">
      {repeat.names.length > 0 && <p>Invitaremos a {joinNames(repeat.names)} {repeat.names.length > 1 ? 'Entrarán cuando acepten.' : 'Entrará cuando acepte.'}</p>}
      {MISSING[repeat.missing] && <Banner tone="aviso">{MISSING[repeat.missing]}</Banner>}
    </div>
  );
}

function InviteFold({ options, value, onChange }: { options: ReadonlyArray<Companion>; value: ReadonlyArray<string>; onChange: (v: ReadonlyArray<string>) => void }) {
  return (
    <details className="plegado">
      <summary className="flex min-h-12 items-center justify-between gap-3 font-semibold">Invitar a compañeros (opcional)<ChevronDown aria-hidden="true" /></summary>
      <div className="flex flex-col gap-3 pt-3">
        <p>Entran los primeros que acepten.</p>
        {options.length === 0
          ? <p className="text-tinta-suave">Ninguno de tus compañeros encaja con este nivel y tipo.</p>
          : <Checks name="invitar" legend="Compañeros" hideLegend value={value} onChange={onChange} options={options.map((c) => ({ value: c.id, label: c.name, hint: c.hint }))} />}
      </div>
    </details>
  );
}

export function CreateForm({ companions, repeat, days, initialDay, elo, gender, me }: Props) {
  const [day, setDay] = useState(initialDay);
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
  const fitting = companions.filter((c) => !open || (c.elo !== null && inRange(c.elo, rangeAround(elo, range)) && c.kinds.includes(kind)));
  const invite = picked.filter((id) => fitting.some((c) => c.id === id));
  const wantsCourt = hasCourt && !choice.opens;
  const kinds = kindOptions(gender);
  const mixed = open && kind === 'mixto';
  const mySeat = mixed ? SEATS.find((s) => seatFits('mixto', s, gender)) ?? 1 : 1;
  const missingHour = tried && !hour ? 'Elige una hora.' : null;
  const missingCourt = tried && wantsCourt && !court ? 'Elige el número de pista.' : null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!hour) {
      document.querySelector<HTMLElement>('input[name="hora"]:not(:disabled)')?.focus();
      return;
    }
    if (choice.busy || (wantsCourt && !court)) return;
    run(() => createMatch({ day, time: hour.time, visibility, range, kind, friendly, court: wantsCourt ? court : null, repeatOf: repeat?.id, invite: repeat ? undefined : invite }));
  };

  return (
    <form onSubmit={submit} noValidate className="grid items-start gap-8 lg:grid-cols-[minmax(0,640px)_minmax(0,1fr)] lg:gap-12">
      <div className="flex min-w-0 flex-col gap-8">
        <fieldset className="min-w-0">
          <legend className="mb-2 font-jost text-seccion font-semibold">Día</legend>
          <div className="dias">
            {days.map((d, i) => (
              <label key={d.day} className="dia">
                <input type="radio" name="dia" checked={day === d.day} onChange={() => { setDay(d.day); setCourt(null); }} aria-label={capital(dayLong(d.day))} />
                <DayFace day={d.day} today={i === 0} />
              </label>
            ))}
          </div>
          {choice.busy && <div className="mt-3"><ErrorText>Ya tienes un partido ese día. Elige otro.</ErrorText></div>}
        </fieldset>

        <div>
          {choice.hours.length === 0
            ? <><h2 className="mb-2 text-seccion">Hora</h2><p>Hoy ya no quedan horas. Elige otro día.</p></>
            : (
              <Choice
                name="hora" legend="Hora" columns={4} value={hour?.time ?? null} onChange={setTime} error={missingHour}
                options={choice.hours.map((h) => ({ value: h.time, label: <span className="cifras">{h.time}</span>, disabled: h.courts.length >= 4 }))}
              />
            )}
          {choice.hours.some((h) => h.courts.length >= 4) && (
            <p className="mt-2 text-menor">
              {choice.hours.filter((h) => h.courts.length >= 4).map((h) => h.time).join(', ')}: las 4 pistas están ocupadas.
            </p>
          )}
          <p className="mt-2 text-menor text-tinta-suave">Dura 1 h 30. Comprueba la hora del turno en el Área de Socios.</p>
        </div>

        {repeat && <RepeatNote repeat={repeat} />}
        {!repeat && <Choice<Visibility>
          name="visibilidad" legend="Quién puede verlo" value={visibility} onChange={setVisibility}
          options={[
            { value: 'abierto', label: 'Abierto', hint: 'Lo ven todos los socios.' },
            { value: 'privado', label: 'Privado', hint: 'Solo quien tenga el enlace.' },
          ]}
        />}
        {open && <Choice<RangeKind> name="nivel" legend="Nivel" value={range} onChange={setRange} options={rangeOptions(elo)} />}
        {open && kinds.length > 1 && (
          <div>
            <Choice<MatchKind> name="tipo" legend="Tipo" columns={2} value={kind} onChange={setKind} options={kinds} />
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

        {!repeat && companions.length > 0 && <InviteFold options={fitting} value={invite} onChange={setPicked} />}

        {choice.opens
          ? (
            <section><h2 className="mb-2 text-seccion">Pista</h2><p>{choice.opens}</p></section>
          ) : (
            <div className="flex flex-col gap-3">
              <Choice
                name="tiene-pista" legend="¿Tienes ya la pista?" columns={2} value={hasCourt ? 'si' : 'no'} onChange={(v) => setHasCourt(v === 'si')}
                options={[{ value: 'no', label: 'Todavía no' }, { value: 'si', label: 'Sí' }]}
              />
              {hasCourt && (
                <Choice
                  name="pista" legend="Número de pista" hideLegend columns={4} value={court ? String(court) : null}
                  onChange={(v) => setCourt(Number(v))} error={missingCourt}
                  options={COURTS.map((n) => ({ value: String(n), label: `Pista ${n}`, disabled: hour?.courts.includes(n) }))}
                />
              )}
            </div>
          )}

        <div className="flex flex-col gap-4">
          <Banner tone="aviso">Crear el partido no reserva la pista. Hay que hacerlo en el Área de Socios.</Banner>
          {choice.leaves && !choice.busy && <p className="font-semibold">{choice.leaves}</p>}
          <ErrorText>{error}</ErrorText>
          <button className="boton boton-principal" disabled={pending || choice.busy || choice.hours.length === 0}>{pending ? 'Creando…' : repeat ? 'Crear e invitar' : 'Crear partido'}</button>
        </div>
      </div>

      <aside className="sticky top-8 hidden max-w-md lg:block" aria-label="Vista previa">
        <p className="mb-3 font-semibold text-tinta-suave">Así lo verán: {dayShort(day)}</p>
        <MatchCard
          preview title={hour ? `${hour.time}–${plusMinutes(hour.time, MATCH_MINUTES)}` : 'Elige hora'}
          match={{
            id: '', day, time: hour?.time ?? '', end: '', status: 'programado', visibility, mine: true,
            range: open ? rangeText(rangeAround(elo, range)) : null, kind: open ? kindText[kind] : null, mixed, friendly,
            tag: { text: 'Faltan 3', tone: 'oro' }, court: wantsCourt && court ? `Pista ${court}` : null, seats: SEATS.map((s) => (s === mySeat ? me : null)),
          }}
        />
      </aside>
    </form>
  );
}
