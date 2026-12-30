'use client';
import { useState } from 'react';
import { acceptPair, acceptPairLink, declinePair, withdrawPair } from '@/app/actions/competitions';
import { CopyLink, WhatsappLink } from '@/components/match/Share';
import { Confirm } from '@/components/ui/Confirm';
import { ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';
import type { MyPair } from '@/lib/competitions/view';

type MineProps = { id: string; pair: MyPair; share: Readonly<{ url: string; text: string }> | null; playing?: boolean };

/** En qué punto está mi pareja y cómo salir. */
export function MyPairCard({ id, pair, share, playing = false }: MineProps) {
  const [leaving, setLeaving] = useState(false);
  const { run, pending, error } = useAct();
  const sealed = pair.status === 'inscrita' || pair.status === 'reserva';
  return (
    <div className="flex flex-col gap-3">
      {!playing && <p role="status" className="rounded-campo bg-brote px-4 py-3 font-semibold">{pair.text}</p>}
      {share && (
        <>
          <p>El enlace vale para una sola persona y hasta que se cierre la inscripción.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <WhatsappLink main text={share.text}>Enviar enlace</WhatsappLink><CopyLink url={share.url} />
          </div>
        </>
      )}
      <ErrorText>{error}</ErrorText>
      {sealed
        ? <button className="boton boton-baja self-start" onClick={() => setLeaving(true)}>Retirarnos</button>
        : <button className="boton boton-baja self-start" disabled={pending} onClick={() => run(() => withdrawPair(id, pair.id, true))}>Cancelar la propuesta</button>}
      <Confirm open={leaving} onClose={() => setLeaving(false)} title="¿Os retiráis?" yes="Retirarnos" no="Seguir" danger action={() => withdrawPair(id, pair.id)}>
        <p>Se retira la pareja entera y no se puede deshacer.</p>
      </Confirm>
    </div>
  );
}

/** Quien recibe la propuesta. `blocked`: por qué ahora no la puede aceptar. */
export function Proposal({ id, pairId, by, blocked }: { id: string; pairId: string; by: string; blocked: string | null }) {
  const { run, pending, error } = useAct();
  return (
    <section className="flex flex-col gap-3 rounded-tarjeta bg-oro-suave p-4" aria-label={`Propuesta de ${by}`}>
      <p className="font-semibold">{by} te propone jugar en pareja.</p>
      {blocked && <p>{blocked}</p>}
      <ErrorText>{error}</ErrorText>
      <div className="flex flex-wrap gap-3">
        {!blocked && <button className="boton boton-principal" disabled={pending} onClick={() => run(() => acceptPair(id, pairId))}>Aceptar</button>}
        <button className="boton boton-secundario" disabled={pending} onClick={() => run(() => declinePair(id, pairId))}>No, gracias</button>
      </div>
    </section>
  );
}

/** Confirmación del enlace: abrirlo no acepta nada. */
export function AcceptLink({ id, code }: { id: string; code: string }) {
  const { run, pending, error } = useAct();
  return (
    <div className="flex flex-col gap-3">
      <ErrorText>{error}</ErrorText>
      <button className="boton boton-principal" disabled={pending} onClick={() => run(() => acceptPairLink(id, code))}>{pending ? 'Guardando…' : 'Aceptar'}</button>
    </div>
  );
}
