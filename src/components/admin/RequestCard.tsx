'use client';
import { useState } from 'react';
import { approve, reject } from '@/app/actions/members';
import { Confirm } from '@/components/ui/Confirm';
import { ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';
import type { RequestView } from '@/lib/view/admin-requests';
import { joinNames } from '@/lib/view/text';
import { Compared } from './Compared';

/** «Lo tiene también Eva Ejemplo (socio aprobado).» */
const sharedText = ({ sharing }: RequestView): string =>
  `${sharing.length === 1 ? 'Lo tiene' : 'Lo tienen'} también ${joinNames(sharing.map((p) => `${p.name} (${p.state.toLowerCase()})`))}.`;

function NumberLine({ request: r, shared }: { request: RequestView; shared: boolean }) {
  if (!r.number) return <p><strong>Sin número de socio.</strong> Comprueba el nombre antes de aprobar.</p>;
  return (
    <>
      <p>Socio <strong className="cifras">{r.number}</strong> {shared && <span className="ml-2 inline-block bg-oro px-2 text-etiqueta font-semibold">Número repetido</span>}</p>
      {shared && <p className="break-words">{sharedText(r)}</p>}
    </>
  );
}

/** `heading`: dentro de un grupo, el título del grupo ya es un `h3`. */
export function RequestCard({ request: r, heading: Heading = 'h3' }: { request: RequestView; heading?: 'h3' | 'h4' }) {
  const [sheet, setSheet] = useState<'comparar' | 'rechazar' | null>(null);
  const { run, pending, error } = useAct();
  const shared = r.sharing.length > 0;
  const close = () => setSheet(null);
  const who = <span className="sr-only"> {shared ? 'de' : 'a'} {r.name}</span>;
  return (
    <article className="tarjeta flex flex-col gap-4 p-5">
      <div>
        <Heading className="break-words text-seccion">{r.name}</Heading>
        <NumberLine request={r} shared={shared} />
        <p className="break-all text-menor text-tinta-suave">{r.email}</p>
        <p className="text-menor text-tinta-suave">Enviada el {r.date}</p>
      </div>
      <ErrorText>{error}</ErrorText>
      <div className="flex flex-wrap gap-3">
        {shared
          ? <button className="boton boton-principal" onClick={() => setSheet('comparar')}>Revisar coincidencia{who}</button>
          : <button className="boton boton-principal" disabled={pending} onClick={() => run(() => approve(r.id))}>{pending ? 'Guardando…' : <>Aprobar{who}</>}</button>}
        <button className="boton boton-baja" disabled={pending} onClick={() => setSheet('rechazar')}>Rechazar<span className="sr-only"> a {r.name}</span></button>
      </div>
      <Confirm
        open={sheet === 'comparar'} onClose={close} title={`¿Apruebas a ${r.name}?`} yes={`Aprobar a ${r.name}`} no="Volver sin aprobar"
        action={() => approve(r.id, r.compared)}
      >
        <Compared request={r} />
      </Confirm>
      <Confirm
        open={sheet === 'rechazar'} onClose={close} title={`¿Rechazas el alta de ${r.name}?`} yes="Rechazar alta" no="Volver" danger
        reasonHint="Lo leerá la persona. Podrá corregir los datos y volver a enviarla." action={(reason) => reject(r.id, reason)}
      />
    </article>
  );
}
