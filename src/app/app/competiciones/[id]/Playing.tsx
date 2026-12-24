import Link from 'next/link';
import { Bracket } from '@/components/competition/Bracket';
import { MyPairCard } from '@/components/competition/MyPair';
import { Rounds } from '@/components/competition/Rounds';
import { HowItIsSorted, Standings } from '@/components/competition/Standings';
import type { CompetitionState } from '@/lib/domain/competition/types';
import { pairText } from '@/lib/domain/competition/names';
import { currentFixture, currentRound, fixtureView, myPair, roundsOf, tablesOf, type FixtureView } from '@/lib/competitions/view';
import type { sourcesFor } from '@/lib/competitions/load';

type Props = { state: CompetitionState; sources: Awaited<ReturnType<typeof sourcesFor>> };

function MyFixture({ id, fixture: f }: { id: string; fixture: FixtureView }) {
  const rival = f.sides.find((s) => s.pair && !s.pair.mine)?.pair;
  return (
    <section aria-labelledby="tu-cruce" className="flex max-w-[720px] flex-col gap-3 rounded-tarjeta bg-oro-suave p-4 sm:p-6">
      <h2 id="tu-cruce" className="text-seccion">Tu cruce</h2>
      <p>
        <span className="block text-menor">{f.roundName}, contra</span>
        <span className="block text-seccion font-semibold [overflow-wrap:anywhere]">{rival ? pairText(rival.names) : 'Por decidir'}</span>
      </p>
      {f.date
        ? <p className="cifras">{f.date.when}</p>
        : <p>{f.state === 'Sin fecha' ? `Tenéis hasta el ${f.deadline} para jugarlo.` : `${f.state}.`}</p>}
      {f.canPropose && <Link href={`/app/competiciones/${id}/cruces/${f.id}`} className="boton boton-principal sm:self-start">Proponer fecha</Link>}
      {f.date && (
        <Link href={`/app/partidos/${f.date.matchId}`} className="boton boton-principal sm:self-start">
          {f.date.todo === 'contestar' ? 'Contestar a la fecha propuesta' : 'Ver el partido'}
        </Link>
      )}
    </section>
  );
}

/** Ficha en juego o terminada: tu cruce, la tabla o el cuadro, y todos los cruces. */
export function Playing({ state, sources }: Props) {
  const { id, format, status } = state.competition;
  const me = sources.viewer.id;
  const current = currentFixture(state, me);
  const mine = status === 'en_juego' ? myPair(state, sources.people, me) : null;
  const rounds = roundsOf(state, sources);
  if (rounds.length === 0) return null;
  const picker = <Rounds competitionId={id} rounds={rounds} initial={currentRound(state)} bracket={format === 'torneo'} />;
  return (
    <>
      {current && <MyFixture id={id} fixture={fixtureView(state, current, sources)} />}
      {format === 'liga' ? (
        <>
          <section aria-labelledby="tabla" className="flex flex-col gap-4">
            <h2 id="tabla" className="text-seccion">Clasificación</h2>
            {tablesOf(state, sources.people, me).map((t, i) => <Standings key={t.name ?? i} table={t} />)}
            <HowItIsSorted />
          </section>
          <section aria-labelledby="cruces" className="flex flex-col gap-4"><h2 id="cruces" className="text-seccion">Todos los cruces</h2>{picker}</section>
        </>
      ) : (
        <section aria-labelledby="cuadro" className="flex flex-col gap-4">
          <h2 id="cuadro" className="text-seccion">Cuadro</h2>
          <div className="lg:hidden">{picker}</div>
          <div className="max-lg:hidden"><Bracket competitionId={id} rounds={rounds} /></div>
        </section>
      )}
      {mine?.status === 'inscrita' && <div className="border-t border-linea pt-6"><MyPairCard id={id} pair={mine} share={null} playing /></div>}
    </>
  );
}
