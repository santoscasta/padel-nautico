import type { Metadata } from 'next';
import Link from 'next/link';
import { PushPrompt } from '@/components/push/PushPrompt';
import { Back } from '@/components/ui/Back';
import { Empty } from '@/components/ui/Notice';
import { freshDeps } from '@/lib/queries';
import { pushKeys } from '@/lib/service/push';
import { requireActive } from '@/lib/session';
import { AvailabilityForm } from './AvailabilityForm';

export const metadata: Metadata = { title: 'Avísame' };

export default async function AlertsPage() {
  const { member: me } = await requireActive();
  const deps = await freshDeps();
  const [value, { publicKey }] = await Promise.all([deps.store.social.getAvailability(me.id), pushKeys(deps)]);
  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-6">
      <Back href="/app" />
      <h1 className="text-pagina">Avísame si sale un partido</h1>
      {me.elo === null ? (
        <Empty actions={<Link href="/nivel" className="boton boton-principal">Contestar cinco preguntas</Link>}>Te falta el nivel para poder jugar.</Empty>
      ) : (
        <>
          <p>Marca cuándo te viene bien. Te avisaremos si sale un partido de tu nivel.</p>
          <AvailabilityForm initial={value} />
          <PushPrompt memberId={me.id} publicKey={publicKey} canPostpone={false} text="Los verás en la campana. Para recibirlos en el móvil, activa los avisos." />
        </>
      )}
    </div>
  );
}
