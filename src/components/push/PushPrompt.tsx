'use client';
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { ErrorText } from '@/components/ui/Notice';
import { IphoneHelp } from './IphoneHelp';
import { usePush } from './usePush';

const LATER = 'pala-avisos-luego';
const PAUSE_MS = 30 * 24 * 60 * 60 * 1000;
const noChange = () => () => {};
const isPaused = () => Date.now() - Number(localStorage.getItem(LATER) ?? 0) < PAUSE_MS;

type Props = { memberId: string; publicKey: string; title?: ReactNode; text?: string; canPostpone?: boolean };

/** Ofrece activar los avisos si este dispositivo aún no los tiene. */
export function PushPrompt({ memberId, publicKey, title, text = '¿Te avisamos si cambia algo?', canPostpone = true }: Props) {
  const { state, pending, error, enable } = usePush(memberId, publicKey);
  const paused = useSyncExternalStore(noChange, isPaused, () => true);
  const [closed, setClosed] = useState(false);
  const [help, setHelp] = useState(false);
  if ((state !== 'apagados' && state !== 'instalar') || (canPostpone && (paused || closed))) return null;
  const later = () => {
    localStorage.setItem(LATER, String(Date.now()));
    setClosed(true);
  };
  return (
    <section aria-label="Avisos" className="flex flex-col gap-3 rounded-campo bg-cielo-suave p-4">
      {title ? <div><h2 className="text-seccion">{title}</h2><p>{text}</p></div> : <p className="font-semibold">{text}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="button" className="boton boton-secundario" disabled={pending} onClick={() => (state === 'instalar' ? setHelp(true) : void enable())}>Activar avisos</button>
        {canPostpone && <button type="button" className="boton boton-secundario" onClick={later}>Ahora no</button>}
      </div>
      <ErrorText>{error}</ErrorText>
      <IphoneHelp open={help} onClose={() => setHelp(false)} />
    </section>
  );
}
