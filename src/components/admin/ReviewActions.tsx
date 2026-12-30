'use client';
import { useState } from 'react';
import { adminDecide } from '@/app/actions/matches';
import { Confirm } from '@/components/ui/Confirm';
import type { Verdict } from '@/lib/view/review';

const ANNUL = { button: 'Anular resultado', title: '¿Anulas el resultado?', text: 'El partido se quedará sin resultado y no moverá ningún nivel. No se puede deshacer.' } as const;

/** Qué se va a guardar y cómo quedan los cuatro. */
export function Effect({ verdict: v }: { verdict: Verdict }) {
  return (
    <>
      <div tabIndex={-1} data-foco className="outline-none">
        <p className="cifras text-hora">{v.score}</p>
        <p className="break-words">{v.versus}</p>
      </div>
      {v.still ? <p className="font-semibold">{v.still}</p> : (
        <div>
          <h3 className="mb-1 font-semibold">Así cambia el nivel</h3>
          <ul>
            {v.levels.map((l) => (
              <li key={l.id} className="flex flex-wrap justify-between gap-x-4 border-t border-linea py-2">
                <span className="min-w-0 break-words">{l.name}</span>
                <span className="cifras"><span className="sr-only">de </span>{l.before}<span aria-hidden="true"> → </span><span className="sr-only"> a </span>{l.after}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p>Se cerrará el partido. No se puede deshacer.</p>
    </>
  );
}

type Props = { id: string; blocked: boolean; first: Verdict; second: Verdict };

export function ReviewActions({ id, blocked, first, second }: Props) {
  const [picked, setPicked] = useState<'primera' | 'segunda' | 'anular' | null>(null);
  if (blocked) return <p className="font-semibold">Has jugado este partido. Tiene que decidir otro administrador.</p>;
  const chosen = picked === 'primera' ? first : picked === 'segunda' ? second : null;
  return (
    <div className="flex flex-col gap-3">
      <button className="boton boton-secundario sm:self-start" onClick={() => setPicked('primera')}>{first.label}</button>
      <button className="boton boton-secundario sm:self-start" onClick={() => setPicked('segunda')}>{second.label}</button>
      <div className="border-t border-linea pt-3"><button className="boton boton-baja" onClick={() => setPicked('anular')}>{ANNUL.button}</button></div>
      <Confirm
        open={picked !== null} onClose={() => setPicked(null)} title={chosen ? '¿Validas este resultado?' : ANNUL.title} yes={chosen?.label ?? ANNUL.button}
        no="Volver" danger={picked === 'anular'} irreversible action={() => adminDecide(id, picked ?? '')}
      >
        {chosen ? <Effect verdict={chosen} /> : <p>{ANNUL.text}</p>}
      </Confirm>
    </div>
  );
}
