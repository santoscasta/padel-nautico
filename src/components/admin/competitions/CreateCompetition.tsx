'use client';
import { useState, type FormEvent } from 'react';
import { createCompetition } from '@/app/actions/competitions';
import { Choice } from '@/components/ui/Choice';
import { ErrorText } from '@/components/ui/Notice';
import { TextField } from '@/components/ui/TextField';
import { useAct } from '@/components/ui/useAct';
import { competitionError, PAIR_LIMITS } from '@/lib/domain/competition/create';
import type { Format } from '@/lib/domain/competition/types';
import { formatTenths, LEVEL_MAX, LEVEL_MIN } from '@/lib/domain/level';
import type { SameKind } from '@/lib/domain/commands';
import { dayLong } from '@/lib/domain/time';

type Props = { today: string; closesOn: string; mondays: ReadonlyArray<string>; firstMonday: string };
const LEVELS = Array.from({ length: LEVEL_MAX - LEVEL_MIN + 1 }, (_, i) => LEVEL_MIN + i);

function LevelSelect({ name, label, value, onChange }: { name: string; label: string; value: number; onChange: (n: number) => void }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block font-semibold">{label}</span>
      <select name={name} className="campo" value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {LEVELS.map((n) => <option key={n} value={n}>{formatTenths(n)}</option>)}
      </select>
    </label>
  );
}

function useCompetitionForm({ closesOn: firstClose, firstMonday }: Props) {
  const [format, setFormat] = useState<Format>('liga');
  const [name, setName] = useState('');
  const [kind, setKind] = useState<SameKind>('todos');
  const [range, setRange] = useState({ min: LEVEL_MIN, max: LEVEL_MAX });
  const [maxPairs, setMaxPairs] = useState<number>(PAIR_LIMITS.liga.initial);
  const [closesOn, setClosesOn] = useState(firstClose);
  const [startsOn, setStartsOn] = useState(firstMonday);
  const [roundWeeks, setRoundWeeks] = useState<1 | 2>(2);
  const chooseFormat = (f: Format) => { setFormat(f); setMaxPairs(PAIR_LIMITS[f].initial); };
  return {
    values: { format, name, kind, range, maxPairs, closesOn, startsOn, roundWeeks },
    set: { chooseFormat, setName, setKind, setRange, setMaxPairs, setClosesOn, setStartsOn, setRoundWeeks },
  };
}

function Form({ onDone, ...props }: Props & { onDone: () => void }) {
  const { values: v, set } = useCompetitionForm(props);
  const [problem, setProblem] = useState<string | null>(null);
  const { run, pending, error } = useAct();
  const limits = PAIR_LIMITS[v.format];
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const wrong = competitionError({ ...v, id: '' }, Date.now());
    setProblem(wrong);
    if (!wrong) run(() => createCompetition(v), onDone);
  };
  return (
    <form onSubmit={submit} noValidate className="tarjeta flex flex-col gap-6 p-4 sm:p-6">
      <Choice<Format>
        name="formato" legend="Formato" value={v.format} onChange={set.chooseFormat}
        options={[
          { value: 'liga', label: 'Liga', hint: 'Grupos. Todas juegan contra todas las de su grupo.' },
          { value: 'torneo', label: 'Torneo', hint: 'Eliminatoria. Quien pierde queda fuera.' },
        ]}
      />
      <TextField name="nombre" label="Nombre" hint="Por ejemplo, Liga de primavera." maxLength={40} value={v.name} onChange={(e) => set.setName(e.target.value)} />
      <Choice<SameKind>
        name="tipo" legend="Tipo" columns={2} value={v.kind} onChange={set.setKind}
        options={[{ value: 'todos', label: 'Todos' }, { value: 'femenino', label: 'Femenino' }, { value: 'masculino', label: 'Masculino' }]}
      />
      <fieldset className="min-w-0">
        <legend className="mb-2 font-jost text-seccion font-semibold">Nivel de cada jugador</legend>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(8rem,100%),1fr))] gap-3">
          <LevelSelect name="minimo" label="Mínimo" value={v.range.min} onChange={(min) => set.setRange({ ...v.range, min })} />
          <LevelSelect name="maximo" label="Máximo" value={v.range.max} onChange={(max) => set.setRange({ ...v.range, max })} />
        </div>
      </fieldset>
      <TextField
        name="parejas" label="Máximo de parejas" type="number" inputMode="numeric" min={limits.min} max={limits.max} hint={`De ${limits.min} a ${limits.max}.`}
        value={v.maxPairs || ''} onChange={(e) => set.setMaxPairs(Number(e.target.value))}
      />
      <TextField name="cierre" label="Cierre de inscripción" type="date" hint="Se cierra a las 23:59 de ese día." min={props.today} value={v.closesOn} onChange={(e) => set.setClosesOn(e.target.value)} />
      <label className="block">
        <span className="mb-1 block font-semibold">Comienzo</span>
        <span className="mb-2 block text-menor text-tinta-suave">Siempre en lunes, al menos 2 días después del cierre.</span>
        <select name="comienzo" className="campo" value={v.startsOn} onChange={(e) => set.setStartsOn(e.target.value)}>
          {props.mondays.map((d) => <option key={d} value={d}>{dayLong(d)}</option>)}
        </select>
      </label>
      <Choice<'1' | '2'>
        name="semanas" legend="Duración de cada ronda" columns={2} value={v.roundWeeks === 1 ? '1' : '2'} onChange={(w) => set.setRoundWeeks(w === '1' ? 1 : 2)}
        options={[{ value: '1', label: '1 semana' }, { value: '2', label: '2 semanas' }]}
      />
      <ErrorText>{problem ?? error}</ErrorText>
      <div className="flex flex-wrap gap-3">
        <button className="boton boton-principal" disabled={pending}>{pending ? 'Creando…' : 'Crear competición'}</button>
        <button type="button" className="boton boton-secundario" onClick={onDone}>Cancelar</button>
      </div>
    </form>
  );
}

export function CreateCompetition(props: Props) {
  const [open, setOpen] = useState(false);
  return open
    ? <Form {...props} onDone={() => setOpen(false)} />
    : <button className="boton boton-principal self-start" onClick={() => setOpen(true)}>Crear competición</button>;
}
