'use client';
import { useState } from 'react';
import { acceptDate, refuseDate, reportNotPlayed } from '@/app/actions/competitions';
import { Confirm } from '@/components/ui/Confirm';
import { ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';

/** «Me viene bien» o «No puedo». Con `block`, solo puede decir que no, y ve por qué. */
export function FixtureAnswer({ matchId, block = null }: { matchId: string; block?: string | null }) {
  const [refusing, setRefusing] = useState(false);
  const { run, pending, error } = useAct();
  return (
    <div className="flex flex-col gap-3">
      <p>{block ?? 'Es para vuestro cruce. No está confirmada hasta que contestéis los cuatro, y todavía no hay pista reservada.'}</p>
      {!block && <button className="boton boton-principal" disabled={pending} onClick={() => run(() => acceptDate(matchId))}>{pending ? 'Guardando…' : 'Me viene bien'}</button>}
      <button className="boton boton-secundario" disabled={pending} onClick={() => setRefusing(true)}>No puedo</button>
      <ErrorText>{error}</ErrorText>
      <Confirm open={refusing} onClose={() => setRefusing(false)} title="¿No puedes ese día?" yes="No puedo" no="Volver" danger action={() => refuseDate(matchId)}>
        <p>Se cancela esta fecha para los cuatro y tendréis que buscar otra.</p>
      </Confirm>
    </div>
  );
}

/** Desde 15 minutos después de la hora y antes de que haya un resultado apuntado. */
export function NotPlayed({ matchId }: { matchId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="boton boton-baja self-start" onClick={() => setOpen(true)}>No se ha jugado</button>
      <Confirm open={open} onClose={() => setOpen(false)} title="¿No se ha jugado?" yes="No se ha jugado" no="Volver" danger action={() => reportNotPlayed(matchId)}>
        <p>El partido se cancela y un administrador decidirá qué pasa con el cruce.</p>
      </Confirm>
    </>
  );
}
