/** Administración → Historial. Quien llama comprueba el permiso `cargos`. */
import { Empty } from '@/components/ui/Notice';
import type { Store } from '@/lib/store/types';
import { adminLogView } from '@/lib/view/admin-log';

export async function History({ store }: { store: Store }) {
  const rows = await adminLogView(store);
  if (rows.length === 0) return <Empty>Aún no hay nada anotado. Aquí verás lo que haga el equipo a partir de ahora.</Empty>;
  return (
    <>
      <p className="text-tinta-suave">Los últimos cambios del equipo. Se borran al cabo de un año.</p>
      <ol className="flex flex-col gap-3">
        {rows.map((r) => (
          <li key={r.key} className="tarjeta flex flex-col gap-1 p-4">
            <p className="break-words font-semibold">{r.what}{r.whom && `: ${r.whom}`}</p>
            {r.detail && <p className="break-words">{r.detail}</p>}
            <p className="text-menor text-tinta-suave">{r.who} · {r.when}</p>
          </li>
        ))}
      </ol>
    </>
  );
}
