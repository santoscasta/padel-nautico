'use client';
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { dismissAbsence } from '@/app/actions/social';
import { Confirm } from '@/components/ui/Confirm';
import type { AbsenceView } from '@/lib/view/absences';

/** «No vino a 2 partidos en 90 días», con el detalle plegado. */
export function Absences({ memberId, name, list }: { memberId: string; name: string; list: ReadonlyArray<AbsenceView> }) {
  const [picked, setPicked] = useState<AbsenceView | null>(null);
  if (list.length === 0) return null;
  return (
    <>
      <details className="plegado rounded-campo bg-oro-suave px-4">
        <summary className="flex min-h-12 items-center justify-between gap-3 font-semibold">
          No vino a {list.length === 1 ? '1 partido' : `${list.length} partidos`} en 90 días<ChevronDown aria-hidden="true" className="flex-none" />
        </summary>
        <ul className="pb-3">
          {list.map((a) => (
            <li key={a.matchId} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-linea py-3">
              <div className="min-w-0">
                <p className="cifras font-semibold">{a.date}</p>
                <p className="text-menor">{a.said}: {a.by}</p>
                {a.confirmed && <p className="text-menor">Este partido tiene resultado confirmado.</p>}
              </div>
              {a.canDismiss
                ? <button className="boton boton-secundario" onClick={() => setPicked(a)}>Descartar<span className="sr-only"> la ausencia del {a.date}</span></button>
                : <p className="text-menor font-semibold">Jugaste este partido. Tiene que decidir otro administrador.</p>}
            </li>
          ))}
        </ul>
      </details>
      <Confirm
        open={picked !== null} onClose={() => setPicked(null)} title="¿Descartas esta ausencia?" yes="Descartar" no="Volver" irreversible
        action={() => dismissAbsence(picked?.matchId ?? '', memberId)}
      >
        <p>Dejará de contar para {name}. No se puede deshacer.</p>
      </Confirm>
    </>
  );
}
