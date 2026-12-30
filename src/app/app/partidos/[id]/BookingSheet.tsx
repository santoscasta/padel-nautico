'use client';
import { ExternalLink } from 'lucide-react';
import { Sheet } from '@/components/ui/Sheet';
import { MEMBERS_AREA_URL } from '@/lib/club';
import type { MatchDetail } from './detail';

/** Haber abierto la web del club no es haber reservado. */
export function BackFromClub({ open, onClose, onOpen }: { open: boolean; onClose: () => void; onOpen: (sheet: 'pista' | 'sin-pista') => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="¿Has podido reservar?">
      <p>Aquí no nos enteramos de la reserva hasta que la apuntas.</p>
      <button type="button" className="boton boton-principal" onClick={() => onOpen('pista')}>Sí, apuntar la pista</button>
      <button type="button" className="boton boton-secundario" onClick={() => onOpen('sin-pista')}>No había pista</button>
      <button type="button" className="boton boton-secundario" onClick={onClose}>Todavía no</button>
    </Sheet>
  );
}

type Props = { detail: MatchDetail; open: boolean; onClose: () => void; onLeave: () => void };

/** Lleva al Área de Socios con los pasos dichos; al volver se pregunta cómo ha ido. */
export function BookingSheet({ detail: d, open, onClose, onLeave }: Props) {
  // Con el enlace ya fuera de la página el navegador no lo abriría: el cambio de hoja espera a que termine el clic.
  const leave = () => { setTimeout(onLeave, 0); };
  return (
    <Sheet open={open} onClose={onClose} title="Reservar la pista">
      <p>Se reserva en la web del club. Allí:</p>
      <ol className="flex flex-col gap-3">
        {d.bookingSteps.map((text, i) => (
          <li key={text} className="flex gap-3">
            <span aria-hidden="true" className="cifras flex size-7 flex-none items-center justify-center rounded-full bg-cielo-suave font-semibold">{i + 1}</span>
            <span className="pt-0.5">{text}</span>
          </li>
        ))}
      </ol>
      {d.otherCourts.length > 0 && <p className="text-menor">Ya apuntadas en otro partido a esta hora: {d.otherCourts.join(', ')}.</p>}
      <p className="rounded-campo bg-oro-suave px-4 py-3">Fíjate en el número de pista: al volver te lo preguntamos para avisar a los demás.</p>
      <a href={MEMBERS_AREA_URL} target="_blank" rel="noopener noreferrer" className="boton boton-principal" onClick={leave}>
        Abrir el Área de Socios<ExternalLink aria-hidden="true" size={20} className="flex-none" /><span className="sr-only"> (se abre en otra pestaña)</span>
      </a>
      <button type="button" className="boton boton-secundario" onClick={onClose}>Ahora no</button>
    </Sheet>
  );
}
