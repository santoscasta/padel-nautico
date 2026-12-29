'use client';
import { useState } from 'react';
import { ErrorText } from '@/components/ui/Notice';
import { IphoneHelp } from './IphoneHelp';
import { usePush } from './usePush';

const HELP = {
  apagados: 'Te avisamos si falta gente, te toca reservar o hay un resultado por confirmar.',
  activos: null,
  instalar: 'En el iPhone hay que instalar Pádel Náutico primero.',
  bloqueados: 'Los avisos están bloqueados. Actívalos en los ajustes del navegador o del móvil, en Pádel Náutico.',
  'no-disponible': 'Este navegador no admite avisos. Los verás aquí, en la campana.',
} as const;

/** Fila del perfil. Hasta saber qué permite el navegador se ve apagada, para que la página no salte. */
export function PushSwitch({ memberId, publicKey, className }: { memberId: string; publicKey: string; className: string }) {
  const { state, pending, error, enable, disable, test } = usePush(memberId, publicKey);
  const [help, setHelp] = useState(false);
  const isOn = state === 'activos';
  const canSwitch = state === null || isOn || state === 'apagados';
  const note = HELP[state ?? 'apagados'];
  return (
    <div className="border-t border-linea">
      {canSwitch
        ? (
          <button type="button" role="switch" aria-checked={isOn} aria-describedby={note ? 'ayuda-avisos' : undefined} disabled={pending || state === null}
            onClick={() => void (isOn ? disable() : enable())} className={className}>
            Avisos en este dispositivo<span className="interruptor" aria-hidden="true" />
          </button>
        )
        : <p className={className}>Avisos en este dispositivo</p>}
      <div className="flex flex-col items-start gap-3 px-5 pb-4 empty:hidden">
        {note && <p id="ayuda-avisos" className="text-menor text-tinta-suave">{note}</p>}
        {isOn && <button type="button" className="boton boton-secundario" disabled={pending} onClick={() => void test()}>Enviar un aviso de prueba</button>}
        {state === 'instalar' && <button type="button" className="boton boton-secundario" onClick={() => setHelp(true)}>Cómo activarlos</button>}
        <ErrorText>{error}</ErrorText>
      </div>
      <IphoneHelp open={help} onClose={() => setHelp(false)} />
    </div>
  );
}
