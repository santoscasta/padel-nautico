import type { Metadata } from 'next';
import Link from 'next/link';
import { Back } from '@/components/ui/Back';
import { Empty } from '@/components/ui/Notice';
import { capital, dateNumber, weekdayOf } from '@/lib/domain/time';
import { freshDeps } from '@/lib/queries';
import { wishDays, wishesOf } from '@/lib/service/wishes';
import { requireActive } from '@/lib/session';
import { originOf } from '@/lib/view/origin';
import { Proposals } from './Proposals';
import { WishForm } from './WishForm';

export const metadata: Metadata = { title: 'Quiero jugar' };

export default async function WishesPage({ searchParams }: PageProps<'/app/quiero'>) {
  const { member: me } = await requireActive();
  const deps = await freshDeps();
  const back = originOf((await searchParams).de) ?? { href: '/app', name: 'Partidos' };
  const wishes = me.elo === null ? [] : await wishesOf(deps, me.id);
  const days = wishDays(deps.now()).map((day) => ({ day, name: weekdayOf(day), short: `${capital(weekdayOf(day).slice(0, 3))} ${dateNumber(day)}` }));
  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-5">
      <Back href={back.href}>{back.name}</Back>
      <div>
        <h1 className="text-pagina">Quiero jugar</h1>
        <p className="mt-1">Marca cuándo puedes esta semana. Si hay tres personas más de tu nivel, eliges la hora y les guardamos plaza.</p>
      </div>
      {me.elo === null ? (
        <Empty actions={<Link href="/nivel" className="boton boton-principal">Contestar cinco preguntas</Link>}>Te falta el nivel para poder jugar.</Empty>
      ) : (
        <>
          {wishes.length > 0 && <Proposals wishes={wishes} />}
          <WishForm days={days} initial={wishes.map(({ day, band }) => ({ day, band }))} />
          <p className="text-menor text-tinta-suave">
            Nadie ve lo que marcas: solo decimos cuánta gente hay. Para tus días de siempre, usa <Link href="/app/avisame" className="enlace">Avísame</Link>.
          </p>
        </>
      )}
    </div>
  );
}
