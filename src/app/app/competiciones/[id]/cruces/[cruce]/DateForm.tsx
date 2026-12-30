'use client';
import { useState, type FormEvent } from 'react';
import { proposeDate } from '@/app/actions/competitions';
import { Calendar, dayClass, DayFace } from '@/components/match/DayNav';
import { Choice } from '@/components/ui/Choice';
import { Banner, ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';
import { capital, dayLong } from '@/lib/domain/time';

export type DateChoice = Readonly<{ day: string; today: boolean; busy: boolean; hours: ReadonlyArray<Readonly<{ time: string; full: boolean }>> }>;
type Props = { competitionId: string; fixtureId: string; days: ReadonlyArray<DateChoice> };

export function DateForm({ competitionId, fixtureId, days }: Props) {
  const [day, setDay] = useState((days.find((d) => !d.busy && d.hours.length > 0) ?? days[0]).day);
  const [time, setTime] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const { run, pending, error } = useAct();
  const choice = days.find((d) => d.day === day) ?? days[0];
  const hour = choice.hours.find((h) => h.time === time && !h.full) ?? null;
  const full = choice.hours.filter((h) => h.full).map((h) => h.time);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!hour) {
      document.querySelector<HTMLElement>('input[name="hora"]:not(:disabled)')?.focus();
      return;
    }
    if (!choice.busy) run(() => proposeDate(competitionId, fixtureId, { day, time: hour.time }));
  };

  return (
    <form onSubmit={submit} noValidate className="flex min-w-0 flex-col gap-8">
      <fieldset className="min-w-0">
        <legend className="mb-2 font-jost text-seccion font-semibold">Día</legend>
        <Calendar days={days.map((d) => d.day)} selected={day}>
          {days.map((d) => (
            <label key={d.day} className={dayClass(d.today, true)}>
              <input type="radio" name="dia" checked={day === d.day} onChange={() => setDay(d.day)} aria-label={capital(dayLong(d.day))} />
              <DayFace day={d.day} today={d.today} />
            </label>
          ))}
        </Calendar>
        {choice.busy && <div className="mt-3"><ErrorText>Ya tienes un partido ese día. Elige otro.</ErrorText></div>}
      </fieldset>
      <div>
        {choice.hours.length === 0 ? <><h2 className="mb-2 text-seccion">Hora</h2><p>Ese día ya no quedan horas. Elige otro.</p></> : (
          <Choice
            name="hora" legend="Hora" columns={4} value={hour?.time ?? null} onChange={setTime} error={tried && !hour ? 'Elige una hora.' : null}
            options={choice.hours.map((h) => ({ value: h.time, label: <span className="cifras">{h.time}</span>, disabled: h.full }))}
          />
        )}
        {full.length > 0 && <p className="mt-2 text-menor">{full.join(', ')}: las 4 pistas están ocupadas.</p>}
      </div>
      <div className="flex flex-col gap-4">
        <Banner tone="aviso">Proponer la fecha no reserva la pista. Hay que hacerlo en el Área de Socios.</Banner>
        <ErrorText>{error}</ErrorText>
        <button className="boton boton-principal" disabled={pending || choice.busy || choice.hours.length === 0}>{pending ? 'Enviando…' : 'Proponer fecha'}</button>
      </div>
    </form>
  );
}
