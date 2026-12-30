'use client';
import { useState } from 'react';
import { Check } from 'lucide-react';
import { saveAvailability } from '@/app/actions/social';
import { ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';
import { BANDS, slotsSummary, type Availability, type SlotKey } from '@/lib/domain/availability';
import { cn } from '@/lib/utils/cn';
import { capital, WEEKDAYS_FROM_MONDAY } from '@/lib/domain/time';

/** Semana tipo: siete días por tres franjas. */
export function AvailabilityForm({ initial }: { initial: Availability }) {
  const [on, setOn] = useState(initial.on);
  const [slots, setSlots] = useState<ReadonlyArray<SlotKey>>(initial.slots);
  const [saved, setSaved] = useState(initial);
  const { run, pending, error } = useAct();
  const dirty = on !== saved.on || [...slots].sort().join() !== [...saved.slots].sort().join();
  const toggle = (slot: SlotKey) => {
    const marked = slots.includes(slot);
    setSlots(marked ? slots.filter((s) => s !== slot) : [...slots, slot]);
    // Marcar una franja solo tiene sentido con los avisos encendidos.
    if (!marked) setOn(true);
  };
  return (
    <form className="disponibilidad flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); run(() => saveAvailability(on, slots), () => setSaved({ on, slots })); }}>
      <button type="button" role="switch" aria-checked={on} onClick={() => setOn(!on)} className="tarjeta flex min-h-14 items-center justify-between gap-3 px-4 py-3 text-left font-semibold">
        Avisos de partidos de mi nivel<span className="interruptor" aria-hidden="true" />
      </button>
      <div className="semana">
        <div className="semana-cabecera" aria-hidden="true">
          <span />{BANDS.map((b) => <span key={b.id}><strong className="block text-menor">{capital(b.name)}</strong>{b.hint}</span>)}
        </div>
        {WEEKDAYS_FROM_MONDAY.map((name, d) => (
          <div key={name} role="group" aria-label={capital(name)} className="semana-dia">
            <span className="semana-nombre" aria-hidden="true"><span className="lg:hidden">{capital(name.slice(0, 3))}</span><span className="hidden lg:inline">{capital(name)}</span></span>
            {BANDS.map((b) => {
              const slot: SlotKey = `${d}-${b.id}`;
              return (
                <label key={b.id} className="casilla">
                  <input type="checkbox" checked={slots.includes(slot)} onChange={() => toggle(slot)} aria-label={`${capital(name)}, ${b.name}, ${b.hint}`} />
                  <Check aria-hidden="true" size={24} strokeWidth={3} className="casilla-marca" />
                </label>
              );
            })}
          </div>
        ))}
      </div>
      <p role="status"><strong className="block">{!on ? 'Avisos apagados' : slots.length > 0 ? 'Te avisaremos' : 'Elige cuándo puedes jugar'}</strong>{slotsSummary(slots)}</p>
      <div className={cn('flex flex-col gap-3', dirty && 'guardar-fijo')}>
        <ErrorText>{error}</ErrorText>
        <button className="boton boton-principal" disabled={pending}>{pending ? 'Guardando…' : 'Guardar disponibilidad'}</button>
      </div>
    </form>
  );
}
