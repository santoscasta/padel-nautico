'use client';
import { useState } from 'react';
import { saveHours } from '@/app/actions/members';
import { ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';

export function HoursForm({ hours }: { hours: ReadonlyArray<string> }) {
  const [time, setTime] = useState('');
  const { run, pending, error } = useAct();
  return (
    <div className="tarjeta flex flex-col gap-5 p-5">
      <p>Son las horas que se pueden elegir al crear un partido. Cambiarlas no toca los partidos ya creados.</p>
      <ul>
        {hours.map((h) => (
          <li key={h} className="flex items-center justify-between border-t border-linea py-1 first:border-t-0">
            <span className="cifras text-seccion">{h}</span>
            <button className="boton boton-baja" disabled={pending} onClick={() => run(() => saveHours(hours.filter((x) => x !== h)))}>Quitar<span className="sr-only"> las {h}</span></button>
          </li>
        ))}
      </ul>
      <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); run(() => saveHours([...hours, time]), () => setTime('')); }}>
        <div className="min-w-0 flex-[1_1_10rem]">
          <label htmlFor="hora-nueva" className="mb-1 block font-semibold">Hora nueva</label>
          <input id="hora-nueva" type="time" min="09:00" max="21:30" required className="campo cifras" value={time} onChange={(e) => setTime(e.target.value)} />
        </div>
        <button className="boton boton-principal" disabled={pending || !time}>{pending ? 'Guardando…' : 'Añadir hora'}</button>
      </form>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
