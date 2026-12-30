import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Back } from '@/components/ui/Back';
import { Banner } from '@/components/ui/Notice';
import { isId, sourcesFor } from '@/lib/competitions/load';
import { FORMAT_TEXT, winnersText } from '@/lib/competitions/summary';
import { dateText } from '@/lib/domain/competition/names';
import type { Competition } from '@/lib/domain/competition/types';
import { kindText, rangeText } from '@/lib/domain/match';
import { capital } from '@/lib/domain/time';
import { cn } from '@/lib/utils/cn';
import { freshDeps } from '@/lib/queries';
import { can } from '@/lib/domain/roles';
import { requireActive } from '@/lib/session';
import { originOf } from '@/lib/view/origin';
import { Playing } from './Playing';
import { Registration } from './Registration';

const viewerOf = (id: string) => requireActive(`/app/competiciones/${encodeURIComponent(id)}`);
const stateOf = cache(async (id: string) => (isId(id) ? (await freshDeps()).store.competitions.get(id) : null));

export async function generateMetadata({ params }: PageProps<'/app/competiciones/[id]'>): Promise<Metadata> {
  const { id } = await params;
  await viewerOf(id);
  return { title: (await stateOf(id))?.competition.name ?? 'Torneos y liga' };
}

const roundText = (c: Competition): string => (c.roundWeeks === 1 ? 'Una semana' : 'Dos semanas');

function Facts({ competition: c }: { competition: Competition }) {
  const facts: ReadonlyArray<readonly [string, string]> = [
    ['Inscripción', `Hasta el ${dateText(c.closesOn)}`], ['Empieza', `El ${dateText(c.startsOn)}`],
    ['Cada ronda', roundText(c)], ['Nivel', capital(rangeText(c.range).replace(/^Nivel /, ''))], ['Tipo', kindText[c.kind]],
  ];
  return (
    <dl className="tarjeta grid grid-cols-[repeat(auto-fit,minmax(min(9rem,100%),1fr))] gap-x-6 gap-y-4 p-4">
      {facts.map(([label, value]) => <div key={label}><dt className="text-menor text-tinta-suave">{label}</dt><dd className="font-semibold">{value}</dd></div>)}
    </dl>
  );
}

export default async function CompetitionPage({ params, searchParams }: PageProps<'/app/competiciones/[id]'>) {
  const [{ id }, { de }] = await Promise.all([params, searchParams]);
  const { member: me, role } = await viewerOf(id);
  const deps = await freshDeps();
  const state = await stateOf(id);
  if (!state) notFound();
  const { competition: c } = state;
  const sources = await sourcesFor(deps, state, { id: me.id, isAdmin: can(role, 'torneos') });
  const origin = originOf(de);
  const wide = c.status !== 'inscripcion' && c.format === 'torneo';
  return (
    <div className={cn('mx-auto flex flex-col gap-6', wide ? 'max-w-[1136px]' : 'max-w-[720px]')}>
      <Back href={origin?.href ?? '/app/competiciones'}>{origin?.name ?? 'Torneos y liga'}</Back>
      <header className="-mt-2 flex flex-col gap-1">
        <p className="text-menor text-tinta-suave">{FORMAT_TEXT[c.format]} de Pádel Náutico</p>
        <h1 className="text-pagina">{c.name}</h1>
      </header>
      {c.status === 'cancelada' && <Banner tone="aviso">Cancelada. {c.reason}</Banner>}
      {c.status === 'terminada' && <Banner tone="bien"><p className="font-semibold">{winnersText(state, sources.people)}</p></Banner>}
      {c.status === 'inscripcion' && <Facts competition={c} />}
      {c.status === 'inscripcion'
        ? <Registration deps={deps} state={state} people={sources.people} me={me} />
        : <Playing state={state} sources={sources} from={origin ? String(de) : null} />}
    </div>
  );
}
