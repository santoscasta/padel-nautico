import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Face } from '@/components/match/Pista';
import { CompanionToggle } from '@/components/profile/CompanionButtons';
import { Back } from '@/components/ui/Back';
import { Missing } from '@/components/ui/Missing';
import { formatLevel, isProvisional, levelBand } from '@/lib/domain/level';
import { shortName } from '@/lib/service/deps';
import { requireActive } from '@/lib/session';
import { getDeps } from '@/lib/store';
import { faceOf } from '@/lib/view/match-view';

export const metadata: Metadata = { title: 'Socio' };

export default async function MemberPage({ params }: PageProps<'/app/socios/[id]'>) {
  const { member: me } = await requireActive();
  const { id } = await params;
  if (id === me.id) redirect('/app/perfil');
  const { store } = await getDeps();
  const other = /^[0-9a-f-]{36}$/i.test(id) ? await store.getMember(id) : null;
  if (other?.status !== 'aprobado') return <Missing text="No encontramos a esta persona." />;

  const [mine, played] = await Promise.all([store.social.companions(me.id), store.social.playedWith(me.id, [id])]);
  const saved = mine.includes(id);
  const soft = isProvisional(other.rated);
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-3">
    <Back href="/app" />
    <article className="tarjeta flex flex-col gap-6 p-6">
      <header className="flex flex-wrap items-center gap-4">
        <span className="cara [--cara:80px]"><Face face={faceOf(other)} /></span>
        <h1 className="min-w-0 break-words text-pagina">{shortName(other)}</h1>
      </header>
      {other.elo !== null && (
        <div>
          <p className="cifras whitespace-nowrap text-nivel text-cesped"><span aria-hidden="true">{soft && '≈'}</span>{formatLevel(other.elo)}</p>
          <p className="font-semibold">{levelBand(other.elo).name} · {soft ? 'Provisional' : 'Estable'}</p>
        </div>
      )}
      <p>{other.played === 1 ? '1 partido jugado' : `${other.played} partidos jugados`}</p>
      {(saved || played.length > 0) && <CompanionToggle id={id} saved={saved} />}
    </article>
    </div>
  );
}
