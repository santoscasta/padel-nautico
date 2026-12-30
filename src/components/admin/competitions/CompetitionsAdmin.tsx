/** Administración → Torneos y liga. */
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import { Rounds } from '@/components/competition/Rounds';
import { Banner, Empty } from '@/components/ui/Notice';
import { running, sourcesFor } from '@/lib/competitions/load';
import { statusLine } from '@/lib/competitions/summary';
import {
  decisionsOf, fixtureView, isClosed, pairLine, pairsWith, roundsOf, type DecisionView, type FixtureView, type PairLine,
} from '@/lib/competitions/view';
import { PAIR_LIMITS } from '@/lib/domain/competition/create';
import { isOpen } from '@/lib/domain/competition/base';
import { pairText } from '@/lib/domain/competition/names';
import type { CompetitionState } from '@/lib/domain/competition/types';
import { addDays, dayOf, momentText, weekdayOf } from '@/lib/domain/time';
import { preview } from '@/lib/service/competition-admin';
import type { Deps } from '@/lib/service/deps';
import { unattendedText } from '@/lib/view/admin-decision';
import { Cancel, Decide, Extend, MoreDays, Publish, WithdrawPair } from './Actions';
import { CreateCompetition } from './CreateCompetition';

type Sources = Awaited<ReturnType<typeof sourcesFor>>;
type Loaded = Readonly<{ state: CompetitionState; sources: Sources }>;
const DEFAULT_CLOSE_DAYS = 14;
const MONDAYS_SHOWN = 26;

const nameOf = (p: PairLine): string => pairText(p.names);
const versus = (f: FixtureView): string => f.sides.map((s) => (s.pair ? nameOf(s.pair) : s.text)).join(' contra ');

function Decision({ state, decision: { fixture: f, blocked, options, decideBy } }: { state: CompetitionState; decision: DecisionView }) {
  const { id, name, format } = state.competition;
  const proposer = options.find((p) => p.id === state.fixtures.find((x) => x.id === f.id)?.firstProposer);
  return (
    <article className="tarjeta flex flex-col gap-3 p-4">
      <div>
        <p className="text-menor text-tinta-suave">{name}, {f.roundName.toLowerCase()}{f.group && `, ${f.group.replace('Grupo', 'grupo')}`}</p>
        <h4 className="font-semibold [overflow-wrap:anywhere]">{versus(f)}</h4>
        {decideBy && <p className="text-menor">{unattendedText(format, momentText(decideBy), proposer ? nameOf(proposer) : null)}</p>}
      </div>
      {blocked
        ? <p className="font-semibold">{blocked}</p>
        : <Decide id={id} fixtureId={f.id} canSkip={format === 'liga'} options={options.map((p) => ({ id: p.id, name: nameOf(p) }))} />}
    </article>
  );
}

function Fold({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="plegado border-t border-linea">
      <summary className="flex min-h-12 items-center justify-between gap-3 font-semibold">{title}<ChevronDown aria-hidden="true" /></summary>
      <div className="flex flex-col gap-3 pb-3">{children}</div>
    </details>
  );
}

function Pairs({ state, sources }: Loaded) {
  const pairs = [...pairsWith(state, 'inscrita'), ...pairsWith(state, 'reserva')].map((p) => ({ ...pairLine(p, sources.people, sources.viewer.id), reserve: p.status === 'reserva' }));
  if (pairs.length === 0) return null;
  return (
    <Fold title={`Parejas (${pairs.length})`}>
      <ul>
        {pairs.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-4 border-t border-linea py-1 first:border-t-0">
            <span className="min-w-0 [overflow-wrap:anywhere]">{nameOf(p)}{p.reserve && ' (reserva)'}</span>
            <WithdrawPair id={state.competition.id} pair={{ id: p.id, name: nameOf(p) }} />
          </li>
        ))}
      </ul>
    </Fold>
  );
}

/** Cruces en marcha a los que se puede dar más tiempo. */
function OpenFixtures({ state, sources }: Loaded) {
  const open = state.fixtures.filter((f) => isOpen(f) && (f.status === 'sin_fecha' || f.status === 'con_fecha'))
    .toSorted((a, b) => a.deadline.localeCompare(b.deadline)).map((f) => fixtureView(state, f, sources));
  if (open.length === 0) return null;
  return (
    <Fold title={`Cruces por jugar (${open.length})`}>
      <ul>
        {open.map((f) => (
          <li key={f.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-linea py-3 first:border-t-0">
            <span className="min-w-0 flex-[1_1_14rem] [overflow-wrap:anywhere]">
              <span className="block">{versus(f)}</span>
              <span className="block text-menor text-tinta-suave">{f.roundName}. {f.date?.when ?? f.state}.{f.due && ` Hasta el ${f.due}.`}</span>
            </span>
            {!f.mine && <MoreDays id={state.competition.id} fixtureId={f.id} label={versus(f)} />}
          </li>
        ))}
      </ul>
    </Fold>
  );
}

/** Con la inscripción cerrada: la previsión y «Publicar cruces», o ampliar si faltan parejas. */
async function Closed({ deps, state, sources }: Loaded & { deps: Deps }) {
  const { id, format, closesOn } = state.competition;
  const today = dayOf(deps.now());
  const next = addDays(closesOn > today ? closesOn : today, 1);
  if (pairsWith(state, 'inscrita').length < PAIR_LIMITS[format].min) {
    return <><Banner tone="aviso">Hacen falta al menos 4 parejas. Amplía la inscripción o cancela.</Banner><Extend id={id} min={next} /></>;
  }
  const draw = await preview(deps, state);
  return (
    <>
      <p>Así quedarían los cruces. Las parejas todavía no los ven.</p>
      <Rounds competitionId={id} rounds={roundsOf(draw, sources).map((r) => ({ ...r, fixtures: r.fixtures.map((f) => ({ ...f, canPropose: false })) }))} initial={1} bracket={format === 'torneo'} />
      <Publish id={id} />
      <Fold title="Ampliar la inscripción"><Extend id={id} min={next} /></Fold>
    </>
  );
}

function Manage({ deps, state, sources }: Loaded & { deps: Deps }) {
  const { id, name, status, maxPairs } = state.competition;
  const now = deps.now();
  return (
    <article className="tarjeta flex flex-col gap-3 p-4">
      <div>
        <h4 className="text-seccion"><Link href={`/app/competiciones/${id}`} className="enlace inline-flex min-h-12 items-center">{name}</Link></h4>
        <p>{statusLine(state, now)}</p>
        {status === 'inscripcion' && <p className="text-menor text-tinta-suave">{pairsWith(state, 'inscrita').length} de {maxPairs} parejas</p>}
      </div>
      {status === 'inscripcion' && isClosed(state, now) && <Closed deps={deps} state={state} sources={sources} />}
      <OpenFixtures state={state} sources={sources} />
      <Pairs state={state} sources={sources} />
      <Cancel id={id} name={name} />
    </article>
  );
}

export async function CompetitionsAdmin({ deps, me }: { deps: Deps; me: string }) {
  const states = await running(deps);
  const loaded = await Promise.all(states.map(async (state): Promise<Loaded> => ({ state, sources: await sourcesFor(deps, state, { id: me, isAdmin: true }) })));
  const decisions = loaded.flatMap(({ state, sources }) => decisionsOf(state, sources).map((decision) => ({ state, decision })));
  const today = dayOf(deps.now());
  const firstMonday = Array.from({ length: 7 }, (_, i) => addDays(today, DEFAULT_CLOSE_DAYS + 2 + i)).find((d) => weekdayOf(d) === 'lunes') ?? today;
  const mondays = Array.from({ length: MONDAYS_SHOWN }, (_, i) => addDays(firstMonday, (i - 2) * 7)).filter((d) => d > today);
  return (
    <>
      <CreateCompetition today={today} closesOn={addDays(today, DEFAULT_CLOSE_DAYS)} mondays={mondays} firstMonday={firstMonday} />
      {decisions.length > 0 && (
        <section aria-labelledby="por-decidir" className="flex flex-col gap-3">
          <h3 id="por-decidir" className="text-seccion">Cruces por decidir</h3>
          {decisions.map(({ state, decision }) => <Decision key={decision.fixture.id} state={state} decision={decision} />)}
        </section>
      )}
      {loaded.length === 0 ? <Empty>No hay ninguna competición en marcha.</Empty> : (
        <section aria-labelledby="en-marcha" className="flex flex-col gap-3">
          <h3 id="en-marcha" className="text-seccion">En marcha</h3>
          {loaded.map((l) => <Manage key={l.state.competition.id} deps={deps} {...l} />)}
        </section>
      )}
    </>
  );
}
