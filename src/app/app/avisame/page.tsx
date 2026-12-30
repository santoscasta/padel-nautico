import type { Metadata } from 'next';
import Link from 'next/link';
import { PushSwitch } from '@/components/push/PushSwitch';
import { Back } from '@/components/ui/Back';
import { Empty } from '@/components/ui/Notice';
import { freshDeps } from '@/lib/queries';
import { pushKeys } from '@/lib/service/push';
import { requireActive } from '@/lib/session';
import { originOf } from '@/lib/view/origin';
import { AvailabilityForm } from './AvailabilityForm';

export const metadata: Metadata = { title: 'Avísame' };

export default async function AlertsPage({ searchParams }: PageProps<'/app/avisame'>) {
  const { member: me } = await requireActive();
  const deps = await freshDeps();
  const back = originOf((await searchParams).de) ?? { href: '/app', name: 'Partidos' };
  const [value, { publicKey }] = await Promise.all([deps.store.social.getAvailability(me.id), pushKeys(deps)]);
  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-5">
      <Back href={back.href}>{back.name}</Back>
      <h1 className="text-pagina">Avísame si sale un partido</h1>
      {me.elo === null ? (
        <Empty actions={<Link href="/nivel" className="boton boton-principal">Contestar cinco preguntas</Link>}>Te falta el nivel para poder jugar.</Empty>
      ) : (
        <>
          <section aria-labelledby="que-partidos" className="flex flex-col gap-4">
            <div>
              <h2 id="que-partidos" className="text-seccion">Qué partidos te proponemos</h2>
              <p>Los de tu nivel, en los días y horas que marques. Puedes cambiarlo cuando quieras.</p>
            </div>
            <AvailabilityForm initial={value} />
          </section>
          <section aria-labelledby="donde-suenan" className="mt-3 flex flex-col gap-4 border-t border-linea pt-6">
            <div>
              <h2 id="donde-suenan" className="text-seccion">Dónde suenan los avisos</h2>
              <p>En la campana los tienes siempre. Aquí eliges si suenan también en este dispositivo.</p>
            </div>
            <div className="tarjeta overflow-hidden [&>div]:border-t-0"><PushSwitch memberId={me.id} publicKey={publicKey} className="fila" /></div>
          </section>
        </>
      )}
    </div>
  );
}
