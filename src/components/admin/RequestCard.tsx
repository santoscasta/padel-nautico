'use client';
import { useState } from 'react';
import { approve, reject } from '@/app/actions/members';
import { Confirm } from '@/components/ui/Confirm';
import { ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';

export type RequestView = Readonly<{ id: string; name: string; number: string; email: string; date: string; repeated: boolean }>;

export function RequestCard({ request: r }: { request: RequestView }) {
  const [rejecting, setRejecting] = useState(false);
  const { run, pending, error } = useAct();
  return (
    <article className="tarjeta flex flex-col gap-4 p-5">
      <div>
        <h3 className="break-words text-seccion">{r.name}</h3>
        {r.number
          ? <p>Socio <strong className="cifras">{r.number}</strong> {r.repeated && <span className="ml-2 inline-block bg-oro px-2 text-etiqueta font-semibold">Número repetido</span>}</p>
          : <p><strong>Sin número de socio.</strong> Comprueba el nombre antes de aprobar.</p>}
        <p className="break-all text-menor text-tinta-suave">{r.email}</p>
        <p className="text-menor text-tinta-suave">Enviada el {r.date}</p>
      </div>
      <ErrorText>{error}</ErrorText>
      <div className="flex flex-wrap gap-3">
        <button className="boton boton-principal" disabled={pending} onClick={() => run(() => approve(r.id))}>{pending ? 'Guardando…' : 'Aprobar'}</button>
        <button className="boton boton-baja" disabled={pending} onClick={() => setRejecting(true)}>Rechazar</button>
      </div>
      <Confirm
        open={rejecting} onClose={() => setRejecting(false)} title={`¿Rechazas el alta de ${r.name}?`} yes="Rechazar alta" no="Volver" danger
        reasonHint="Lo leerá la persona. Podrá corregir los datos y volver a enviarla." action={(reason) => reject(r.id, reason)}
      />
    </article>
  );
}
