import type { Metadata } from 'next';
import Link from 'next/link';
import { Face } from '@/components/match/Pista';
import { MuteOff, RemoveCompanion } from '@/components/profile/CompanionButtons';
import { Back } from '@/components/ui/Back';
import { Empty } from '@/components/ui/Notice';
import { levelHint } from '@/lib/view/text';
import { shortName } from '@/lib/service/deps';
import { requireActive } from '@/lib/session';
import { getDeps } from '@/lib/store';
import { faceOf } from '@/lib/view/match-view';

export const metadata: Metadata = { title: 'Compañeros' };

const HISTORY = '/app/mis-partidos#jugados';

export default async function CompanionsPage() {
  const { member: me } = await requireActive();
  const { store } = await getDeps();
  const [mine, muted] = await Promise.all([store.social.companions(me.id), store.social.mutes(me.id)]);
  const people = (await store.getMembers([...new Set([...mine, ...muted])])).toSorted((a, b) => shortName(a).localeCompare(shortName(b), 'es'));
  const companions = people.filter((p) => mine.includes(p.id) && p.status === 'aprobado');
  const silenced = people.filter((p) => muted.includes(p.id));

  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-6">
      <Back href="/app/perfil">Perfil</Back>
      <h1 className="text-pagina">Compañeros</h1>
      {companions.length === 0
        ? <Empty actions={<Link href={HISTORY} className="boton boton-secundario">Ver mis partidos jugados</Link>}>Aún no has guardado a nadie. Puedes guardar compañeros después de un partido, desde su ficha o desde el perfil de cada persona.</Empty>
        : (
          <>
            <div className="-mt-3"><p>Puedes guardar compañeros después de un partido.</p><Link href={HISTORY} className="enlace inline-flex min-h-12 items-center">Ver mis partidos jugados</Link></div>
            <ul className="tarjeta px-4">
              {companions.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-3 border-t border-linea py-3 first:border-t-0">
                  <span className="cara [--cara:48px]"><Face face={faceOf(p)} /></span>
                  <span className="min-w-0 flex-[1_1_4rem]">
                    <Link href={`/app/socios/${p.id}`} className="flex min-h-12 items-center break-words font-semibold hover:underline">{shortName(p)}</Link>
                    {p.elo !== null && <span className="cifras block text-menor text-tinta-suave">{levelHint(p)}</span>}
                  </span>
                  <RemoveCompanion id={p.id} name={shortName(p)} />
                </li>
              ))}
            </ul>
          </>
        )}
      {silenced.length > 0 && (
        <section aria-labelledby="silenciadas" className="flex flex-col gap-3">
          <h2 id="silenciadas" className="text-seccion">Invitaciones silenciadas</h2>
          <ul className="tarjeta px-4">
            {silenced.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-linea py-2 first:border-t-0">
                <span className="min-w-0 break-words font-semibold">{shortName(p)}</span><MuteOff id={p.id} name={shortName(p)} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
