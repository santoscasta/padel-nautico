import { Bracket } from '@/components/competition/Bracket';
import { MyFixture } from '@/components/competition/MyFixture';
import { MyPairCard } from '@/components/competition/MyPair';
import { RoundsInUrl } from '@/components/competition/Rounds';
import { HowItIsSorted, Standings } from '@/components/competition/Standings';
import type { CompetitionState } from '@/lib/domain/competition/types';
import {
  currentFixture, currentRound, currentRoundText, fixtureView, myPair, ownTablesFirst, roundHref, roundsOf, seeRoundText, tablesOf, type TableView,
} from '@/lib/competitions/view';
import type { sourcesFor } from '@/lib/competitions/load';
import { withOrigin } from '@/lib/view/origin';

type Sources = Awaited<ReturnType<typeof sourcesFor>>;
/** `from`: de dónde se viene (`de`), para no perderlo al cambiar de ronda. */
type Props = { state: CompetitionState; sources: Sources; from: string | null };

function Mine({ state, sources, from }: Props) {
  const { id } = state.competition;
  const current = currentFixture(state, sources.viewer.id);
  if (!current) return null;
  const fixture = fixtureView(state, current, sources);
  const href = roundHref(id, fixture.round);
  return <MyFixture competitionId={id} fixture={fixture} round={{ href: from ? withOrigin(href, from) : href, text: seeRoundText(fixture.roundName) }} />;
}

const Tables = ({ tables }: { tables: ReadonlyArray<TableView> }) => tables.map((t, i) => <Standings key={t.name ?? i} table={t} />);

/** La tabla propia, los cruces y, al final, los otros grupos: así no hay que pasar por ellos para llegar a los cruces. */
function League({ tables, picker }: { tables: ReadonlyArray<TableView>; picker: React.ReactNode }) {
  const { first, rest } = ownTablesFirst(tables);
  return (
    <>
      <section aria-labelledby="tabla" className="flex flex-col gap-4">
        <h2 id="tabla" className="text-seccion">Clasificación</h2>
        <Tables tables={first} />
        <HowItIsSorted />
      </section>
      <section aria-labelledby="cruces" className="flex flex-col gap-4"><h2 id="cruces" className="text-seccion">Todos los cruces</h2>{picker}</section>
      {rest.length > 0 && (
        <section aria-labelledby="otros-grupos" className="flex flex-col gap-4">
          <h2 id="otros-grupos" className="text-seccion">{rest.length === 1 ? 'Clasificación del otro grupo' : 'Clasificación de los otros grupos'}</h2>
          <Tables tables={rest} />
        </section>
      )}
    </>
  );
}

/** Ficha en juego o terminada: tu cruce, la tabla o el cuadro, y todos los cruces. */
export function Playing({ state, sources, from }: Props) {
  const { id, format, status } = state.competition;
  const me = sources.viewer.id;
  const isLive = status === 'en_juego';
  const mine = isLive ? myPair(state, sources.people, me) : null;
  const rounds = roundsOf(state, sources);
  if (rounds.length === 0) return null;
  const now = currentRound(state);
  const picker = <RoundsInUrl competitionId={id} rounds={rounds} initial={now} current={isLive ? now : null} bracket={format === 'torneo'} />;
  return (
    <>
      {isLive && <p className="font-semibold">{currentRoundText(state)}</p>}
      <Mine state={state} sources={sources} from={from} />
      {format === 'liga' ? <League tables={tablesOf(state, sources.people, me)} picker={picker} /> : (
        <section aria-labelledby="cruces" className="flex flex-col gap-4">
          <h2 id="cruces" className="text-seccion">Cuadro</h2>
          <div className="lg:hidden">{picker}</div>
          <div className="max-lg:hidden"><Bracket competitionId={id} rounds={rounds} /></div>
        </section>
      )}
      {mine?.status === 'inscrita' && <div className="border-t border-linea pt-6"><MyPairCard id={id} pair={mine} share={null} playing /></div>}
    </>
  );
}
