'use client';
import { ExternalLink } from 'lucide-react';
import { takeCharge } from '@/app/actions/matches';
import { ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';
import { MEMBERS_AREA_URL } from '@/lib/club';
import type { MatchDetail } from './detail';
import type { SheetName } from './MatchSheets';

type Props = { detail: MatchDetail; open: (sheet: SheetName) => void };

/** Los nombres cortos ya acaban en punto («Ana P.»). */
export const stop = (name: string): string => (name.endsWith('.') ? name : `${name}.`);
export const holderText = (d: MatchDetail): string => (d.court.holderIsMe ? 'a tu nombre.' : `a nombre de ${stop(d.court.holder ?? 'su titular')}`);

function Reserved({ detail: d, open }: Props) {
  return (
    <>
      <p><strong>Pista {d.court.number}</strong>, {holderText(d)} El titular deja el carnet al recoger la llave.</p>
      <div className="grid grid-cols-2 gap-3">
        <button className="boton boton-secundario" onClick={() => open('pista')}>Cambiar</button>
        <button className="boton boton-baja" onClick={() => open('quitar-pista')}>Quitar pista</button>
      </div>
    </>
  );
}

export function CourtBlock(props: Props) {
  const { detail: d, open } = props;
  const { run, pending, error } = useAct();
  const failed = d.court.state === 'no_conseguida';
  // El botón principal ya puede ser «Apuntar la pista»: no se repite.
  const showNote = d.step.do !== 'apuntar-pista';

  return (
    <section className="tarjeta flex flex-col gap-4 p-4" aria-labelledby="titulo-pista">
      <h2 id="titulo-pista" className="text-seccion">Pista</h2>
      {d.court.state === 'reservada' ? <Reserved {...props} /> : (
        <>
          <p className="rounded-campo bg-oro-suave px-4 py-3">Pala no reserva. Resérvala en el Área de Socios y apúntala aquí.</p>
          {failed ? (
            <p>
              <strong>No había pista a las {d.view.time}.</strong>{' '}
              {d.isOrganizer ? 'Cambia la hora o cancela el partido.' : `${d.organizer} puede cambiar la hora o cancelar.`}
            </p>
          ) : (
            <p>Sin reservar. {d.isBooker ? 'Te encargas tú.' : `Se encarga ${stop(d.booker)}`}</p>
          )}
          {d.opens && <p>La reserva se abre el {d.opens}.</p>}
          {d.canBook && (
            <>
              <a href={MEMBERS_AREA_URL} target="_blank" rel="noopener noreferrer" className="boton boton-secundario">
                Reservar en el Área de Socios<ExternalLink aria-hidden="true" size={20} className="flex-none" /><span className="sr-only"> (se abre en otra pestaña)</span>
              </a>
              <p className="text-menor text-tinta-suave">4 € por pista y turno, 6 € con luz, según las normas publicadas en 2023.</p>
              <div className="flex flex-wrap gap-3 *:flex-1">
                {showNote && <button className="boton boton-secundario" onClick={() => open('pista')}>Apuntar la pista</button>}
                {!failed && <button className="boton boton-secundario" onClick={() => open('sin-pista')}>No hay pista</button>}
              </div>
            </>
          )}
          {!d.isBooker && (
            <button className="boton boton-secundario" disabled={pending} onClick={() => run(() => takeCharge(d.view.id))}>
              {pending ? 'Guardando…' : 'Me encargo yo'}
            </button>
          )}
        </>
      )}
      <ErrorText>{error}</ErrorText>
    </section>
  );
}
