import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Plain } from '@/components/shell/Plain';
import { getViewer, isActive } from '@/lib/session';
import { freshDeps } from '@/lib/queries';
import { TEXT_NO_MATCH } from '@/lib/service/deps';

// La vista previa es siempre la misma: no dice nada del partido.
export const metadata: Metadata = { title: 'Partido de pádel' };

export default async function SharedLinkPage({ params }: PageProps<'/p/[codigo]'>) {
  const { codigo } = await params;
  const viewer = await getViewer();
  if (isActive(viewer)) {
    const match = await (await freshDeps()).store.getMatchByCode(codigo);
    if (match) redirect(`/app/partidos/${match.id}?c=${encodeURIComponent(codigo)}`);
    return (
      <Plain session>
        <h1 className="text-pagina">No está aquí</h1>
        <p>{TEXT_NO_MATCH}</p>
        <Link href="/app" className="boton boton-principal self-start">Ver partidos</Link>
      </Plain>
    );
  }
  if (viewer) redirect('/alta?enlace=1');
  return (
    <Plain>
      <h1 className="text-pagina">Te han invitado a un partido de pádel</h1>
      <p>Para verlo hay que ser socio o aspirante del Náutico y tener cuenta en Pádel Náutico.</p>
      <Link href={`/login?next=${encodeURIComponent(`/p/${codigo}`)}`} className="boton boton-principal self-start">Entrar para verlo</Link>
    </Plain>
  );
}
