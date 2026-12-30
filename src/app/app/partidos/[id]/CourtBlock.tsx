'use client';
import { takeCharge } from '@/app/actions/matches';
import { ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';
import type { MatchDetail } from './detail';
import type { SheetName } from './MatchSheets';

type Props = { detail: MatchDetail; open: (sheet: SheetName) => void;
  /** Reservar es lo que le toca ahora: el bloque va arriba y con su título. */
  first?: boolean };

/** Los nombres cortos ya acaban en punto («Ana P.»). */
export const stop = (name: string): string => (name.endsWith('.') ? name : `${name}.`);
export const holderText = (d: MatchDetail): string => (d.court.holderIsMe ? 'a tu nombre.' : `a nombre de ${stop(d.court.holder ?? 'su titular')}`);

function Reserved({ detail: d, open }: Props) {
  return (
    <>
      <p><strong>Pista {d.court.number}</strong>, {holderText(d)} El titular deja el carnet al recoger la llave.</p>
      <div className="grid grid-cols-2 gap-3">
        <button className="boton boton-secundario" onClick={() => open('pista')}>Cambiar pista</button>
        <button className="boton boton-baja" onClick={() => open('quitar-pista')}>Quitar pista</button>
      </div>
    </>
  );
}

/** Reservar se hace fuera; apuntar, aquí. Son dos botones distintos para que nadie dé por hecho lo uno con lo otro. */
function Book({ detail: d, open, first, failed }: Props & { failed: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      <button className={`boton ${first && d.step.do !== 'cambiar-hora' ? 'boton-principal' : 'boton-secundario'}`} onClick={() => open('reservar')}>Reservar en el Área de Socios</button>
      {/* Si ya es el botón principal de la ficha, no se repite. */}
      {d.step.do !== 'apuntar-pista' && <button className="boton boton-secundario" onClick={() => open('pista')}>Ya he reservado · Apuntar pista</button>}
      {!failed && <button className="enlace min-h-12 self-start" onClick={() => open('sin-pista')}>No hay pista</button>}
    </div>
  );
}

export function CourtBlock(props: Props) {
  const { detail: d, open, first = false } = props;
  const { run, pending, error } = useAct();
  const failed = d.court.state === 'no_conseguida';

  return (
    <section className="tarjeta flex flex-col gap-4 p-4" aria-labelledby="titulo-pista">
      <h2 id="titulo-pista" tabIndex={-1} className="text-seccion">{first && d.isBooker && d.court.state !== 'reservada' ? 'Te encargas de la pista' : 'Pista'}</h2>
      {d.court.state === 'reservada' ? <Reserved {...props} /> : (
        <>
          {first && <p className="cifras font-semibold"><span className="inline-block first-letter:uppercase">{d.dayText}</span>, de {d.view.time} a {d.view.end}</p>}
          <p>Pádel Náutico no reserva. Resérvala en el Área de Socios y apúntala aquí.</p>
          {failed ? (
            <p>
              <strong>No había pista a las {d.view.time}.</strong>{' '}
              {d.isOrganizer ? 'Cambia la hora o cancela el partido.' : `${d.organizer} puede cambiar la hora o cancelar.`}
            </p>
          ) : (
            !(first && d.isBooker) && <p>Sin reservar. {d.isBooker ? 'Te encargas tú.' : `Se encarga ${stop(d.booker)}`}</p>
          )}
          {d.opens && <p>La reserva se abre el {d.opens}.</p>}
          {/* Fuera del bloque de reservar: también hace falta cuando ya no se puede reservar. */}
          {d.step.do === 'cambiar-hora' && <button className="boton boton-principal" onClick={() => open('hora')}>Cambiar la hora</button>}
          {d.canBook && <Book {...props} failed={failed} />}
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
