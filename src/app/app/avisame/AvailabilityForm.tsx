'use client';
import { useState } from 'react';
import { saveAvailability } from '@/app/actions/social';
import { ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';
import { BANDS, type Availability, type SlotKey } from '@/lib/domain/availability';
import { capital, WEEKDAYS_FROM_MONDAY } from '@/lib/domain/time';

/** Semana tipo: siete días por tres franjas. */
export function AvailabilityForm({ initial }: { initial: Availability }) {
  const [on, setOn] = useState(initial.on);
  const [slots, setSlots] = useState<ReadonlyArray<SlotKey>>(initial.slots);
  const { run, pending, error } = useAct();
  const toggle = (slot: SlotKey) => {
    const marked = slots.includes(slot);
    setSlots(marked ? slots.filter((s) => s !== slot) : [...slots, slot]);
    // Marcar una franja solo tiene sentido con los avisos encendidos.
    if (!marked) setOn(true);
  };
  return (
    <form className="flex flex-col gap-6" onSubmit={(e) => { e.preventDefault(); run(() => saveAvailability(on, slots)); }}>
      <button type="button" role="switch" aria-checked={on} onClick={() => setOn(!on)} className="flex min-h-12 items-center gap-3 self-start font-semibold">
        <span className="interruptor" aria-hidden="true" />Avisarme
      </button>
      <div className="semana">
        <div className="semana-cabecera" aria-hidden="true">
          <span />{BANDS.map((b) => <span key={b.id}><strong className="block">{capital(b.name)}</strong>{b.hint}</span>)}
        </div>
        {WEEKDAYS_FROM_MONDAY.map((name, d) => (
          <div key={name} role="group" aria-label={capital(name)} className="semana-dia">
            <span className="semana-nombre" aria-hidden="true">{capital(name)}</span>
            {BANDS.map((b) => {
              const slot: SlotKey = `${d}-${b.id}`;
              return (
                <label key={b.id} className="opcion opcion-corta casilla">
                  <input type="checkbox" checked={slots.includes(slot)} onChange={() => toggle(slot)} aria-label={`${capital(name)}, ${b.name}, ${b.hint}`} />
                  <span aria-hidden="true" className="casilla-marca" />
                  <span aria-hidden="true" className="font-semibold md:sr-only">{capital(b.name)}</span>
                </label>
              );
            })}
          </div>
        ))}
      </div>
      <p className="text-menor text-tinta-suave md:hidden">{BANDS.map((b) => `${capital(b.name)}, ${b.hint}`).join('. ')}.</p>
      <ErrorText>{error}</ErrorText>
      <button className="boton boton-principal" disabled={pending}>{pending ? 'Guardando…' : 'Guardar'}</button>
    </form>
  );
}
