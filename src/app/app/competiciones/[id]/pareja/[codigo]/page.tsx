import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AcceptLink } from '@/components/competition/MyPair';
import { VisibleToMembers } from '@/components/competition/Visible';
import { isId } from '@/lib/competitions/load';
import { isClosed } from '@/lib/competitions/view';
import { dateText } from '@/lib/domain/competition/names';
import type { CompetitionState, Pair } from '@/lib/domain/competition/types';
import { dayLong } from '@/lib/domain/time';
import { freshDeps } from '@/lib/queries';
import { shortName } from '@/lib/service/deps';
import { pairByCode } from '@/lib/service/pairs';
import { requireActive } from '@/lib/session';

// La vista previa del enlace no dice de quién es.
export const metadata: Metadata = { title: 'Jugar en pareja', referrer: 'no-referrer' };

function whyNot(s: CompetitionState, pair: Pair | null, me: string, now: number): string | null {
  if (s.competition.status === 'cancelada') return 'La competición se ha cancelado.';
  if (s.competition.status !== 'inscripcion' || isClosed(s, now)) return `La inscripción se cerró el ${dayLong(s.competition.closesOn)}.`;
  if (!pair) return 'Este enlace ya no sirve. Pide otro a tu pareja.';
  return pair.proposedBy === me ? 'Este enlace es para tu pareja. Envíaselo.' : null;
}

/** Abrir el enlace no acepta nada: hay que pulsar «Aceptar». */
export default async function PairLinkPage({ params }: PageProps<'/app/competiciones/[id]/pareja/[codigo]'>) {
  const { id, codigo } = await params;
  const { member: me } = await requireActive(`/app/competiciones/${encodeURIComponent(id)}/pareja/${encodeURIComponent(codigo)}`);
  const deps = await freshDeps();
  const state = isId(id) ? await deps.store.competitions.get(id) : null;
  if (!state) notFound();
  const { name, closesOn } = state.competition;
  const pair = pairByCode(state, codigo);
  const reason = whyNot(state, pair, me.id, deps.now());
  const by = pair && !reason ? shortName(await deps.store.getMember(pair.proposedBy)) : null;
  return (
    <div className="tarjeta mx-auto flex max-w-xl flex-col gap-4 p-6">
      <h1 className="text-pagina">{by ? `${by} te propone jugar en pareja` : name}</h1>
      {reason ? <p>{reason}</p> : (
        <>
          <p><strong>{name}</strong>. Inscripción hasta el {dateText(closesOn)}.</p>
          <VisibleToMembers />
          {me.elo === null
            ? <><p className="font-semibold">Antes te falta el nivel. Contesta y vuelve a abrir el enlace.</p><Link href="/nivel" className="boton boton-principal">Contestar cinco preguntas</Link></>
            : <AcceptLink id={id} code={codigo} />}
        </>
      )}
      <Link href={`/app/competiciones/${id}`} className="boton boton-secundario">{reason ? 'Ver la competición' : 'Ver la competición antes'}</Link>
    </div>
  );
}
