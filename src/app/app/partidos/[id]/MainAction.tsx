'use client';
import Link from 'next/link';
import { answerResult } from '@/app/actions/matches';
import { WhatsappLink } from '@/components/match/Share';
import { ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';
import type { MatchDetail } from './detail';
import type { SheetName } from './MatchSheets';

type Props = { detail: MatchDetail; open: (sheet: SheetName) => void };

/** Lo único importante que puede hacer ahora quien mira. */
export function MainAction(props: Props) {
  const act = useAct();
  // El error queda fuera: si otro jugador se adelanta, la acción cambia y aun así hay que explicarlo.
  return <div className="flex flex-col gap-3 empty:hidden"><Step {...props} {...act} /><ErrorText>{act.error}</ErrorText></div>;
}

function Step({ detail: d, open, run, pending }: Props & Pick<ReturnType<typeof useAct>, 'run' | 'pending'>) {
  const { step, view } = d;
  const resultUrl = `/app/partidos/${view.id}/resultado`;
  const main = (text: string, sheet: SheetName) => <button className="boton boton-principal w-full" onClick={() => open(sheet)}>{text}</button>;

  switch (step.do) {
    case 'unirse': return main('Unirme al partido', 'unirse');
    case 'reservar-pista': return main('Reservar la pista', 'reservar');
    case 'apuntar-pista': return main('Apuntar la pista', 'pista');
    case 'cambiar-hora': return main('Cambiar la hora', 'hora');
    case 'compartir': return d.share && <WhatsappLink main text={d.share.text}>Compartir por WhatsApp</WhatsappLink>;
    case 'resultado': return <Link href={resultUrl} className="boton boton-principal">Apuntar resultado</Link>;
    case 'bloqueado': return (
      <div className="flex flex-col gap-2">
        <button className="boton" disabled aria-describedby="motivo">Unirme al partido</button>
        <p id="motivo" className="font-semibold">{step.text}</p>
        {d.elo === null && <Link href="/nivel" className="boton boton-principal">Contestar cinco preguntas</Link>}
      </div>
    );
    case 'confirmar':
    case 'responder': {
      const first = step.do === 'confirmar';
      return (
        <div className="flex flex-col gap-3">
          <p>{step.text}</p>
          {step.accept && (
            <button className="boton boton-principal" disabled={pending} onClick={() => run(() => answerResult(view.id, first ? 'confirmar' : 'aceptar'))}>
              {pending ? 'Guardando…' : first ? 'Confirmar resultado' : 'Aceptar su versión'}
            </button>
          )}
          {first
            ? <Link href={resultUrl} className="boton boton-secundario">No es correcto</Link>
            : <button className="boton boton-secundario" disabled={pending} onClick={() => run(() => answerResult(view.id, 'rechazar'))}>No estoy de acuerdo</button>}
        </div>
      );
    }
    case 'nada': return step.text ? <p className="rounded-campo bg-cielo-suave px-4 py-3 font-semibold">{step.text}</p> : null;
  }
}
