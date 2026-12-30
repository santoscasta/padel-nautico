/** Administración → Solicitudes. */
import { Empty } from '@/components/ui/Notice';
import { sharingNumber } from '@/lib/service/members';
import type { Member, Store } from '@/lib/store/types';
import { groupRequests, requestView } from '@/lib/view/admin-requests';
import { RequestCard } from './RequestCard';

export async function Requests({ store, requests }: { store: Store; requests: ReadonlyArray<Member> }) {
  if (requests.length === 0) return <Empty>No hay solicitudes pendientes.</Empty>;
  // Buscar a las demás personas cuesta una consulta por solicitud: solo se hace con los números que se repiten.
  const uses = await store.numbersInUse(requests.flatMap((r) => r.memberNumber ?? []));
  const views = await Promise.all(requests.map(async (r) =>
    requestView(r, (uses[r.memberNumber ?? ''] ?? 0) > 1 ? await sharingNumber({ store }, r) : [])));
  return groupRequests(views).map(({ number, requests: together }) => (number === null
    ? <RequestCard key={together[0].id} request={together[0]} />
    : (
      <section key={together[0].id} aria-labelledby={`numero-${number}`} className="flex flex-col gap-3 rounded-tarjeta bg-oro-suave p-3">
        <h3 id={`numero-${number}`} className="px-2 pt-1 font-semibold">{together.length} solicitudes con el número <span className="cifras">{number}</span></h3>
        {together.map((r) => <RequestCard key={r.id} request={r} heading="h4" />)}
      </section>
    )));
}
