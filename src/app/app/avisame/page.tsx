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
    <div className="mx-auto flex max-w-[640px] flex-col gap-5">
      <Back href="/app" />
      <h1 className="text-pagina">Avísame si sale un partido</h1>
      {me.elo === null ? (
        <Empty actions={<Link href="/nivel" className="boton boton-principal">Contestar cinco preguntas</Link>}>Te falta el nivel para poder jugar.</Empty>
      ) : (
        <>
          <p className="-mt-3">Marca cuándo te viene bien jugar. Puedes cambiarlo cuando quieras.</p>
          <AvailabilityForm initial={value} />
          <PushPrompt memberId={me.id} publicKey={publicKey} canPostpone={false} title={<>Recibir también en este <span className="lg:hidden">móvil</span><span className="hidden lg:inline">dispositivo</span></>} text="Ahora los verás solo en la campana, dentro de la app." />
        </>
      )}
    </div>
  );
}
