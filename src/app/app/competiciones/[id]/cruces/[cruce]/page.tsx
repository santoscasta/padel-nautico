import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Back } from '@/components/ui/Back';
import { isId, sourcesFor } from '@/lib/competitions/load';
import { fixtureView } from '@/lib/competitions/view';
import { hasLead } from '@/lib/domain/commands';
import { playersOf } from '@/lib/domain/competition/base';
import { pairText } from '@/lib/domain/competition/names';
import { COURTS } from '@/lib/domain/match';
import { addDays, dayOf, MAX_DAYS_AHEAD, type Day } from '@/lib/domain/time';
import { freshDeps } from '@/lib/queries';
import type { Deps } from '@/lib/service/deps';
import { can } from '@/lib/domain/roles';
import { requireActive } from '@/lib/session';
import { withOrigin } from '@/lib/view/origin';
import { DateForm, type DateChoice } from './DateForm';

export const metadata: Metadata = { title: 'Proponer fecha' };

async function choicesFor({ store, now: clock }: Deps, me: string, deadline: Day): Promise<ReadonlyArray<DateChoice>> {
  const now = clock();
  const today = dayOf(now);
  const days = Array.from({ length: MAX_DAYS_AHEAD + 1 }, (_, i) => addDays(today, i)).filter((d) => d <= deadline);
  const [hours, mine, taken] = await Promise.all([
    store.getHours(), store.listForMember(me), Promise.all(days.map((d) => store.courtsTaken(d))),
  ]);
  return days.map((day, i) => ({
    day, today: day === today, busy: mine.some((m) => m.day === day),
    hours: hours.filter((h) => hasLead(day, h, now)).map((time) => ({ time, full: (taken[i][time] ?? []).length >= COURTS.length })),
  }));
}

export default async function ProposeDatePage({ params }: PageProps<'/app/competiciones/[id]/cruces/[cruce]'>) {
  const { id, cruce } = await params;
  const { member: me, role } = await requireActive(`/app/competiciones/${encodeURIComponent(id)}`);
  const deps = await freshDeps();
  const state = isId(id) ? await deps.store.competitions.get(id) : null;
  const fixture = state?.fixtures.find((f) => f.id === decodeURIComponent(cruce));
  if (!state || !fixture || !playersOf(state, fixture).includes(me.id)) notFound();
  const view = fixtureView(state, fixture, await sourcesFor(deps, state, { id: me.id, isAdmin: can(role, 'torneos') }));
  const rival = view.sides.find((s) => s.pair && !s.pair.mine)?.pair;
  const days = view.canPropose ? await choicesFor(deps, me.id, fixture.deadline) : [];
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <Back href={`/app/competiciones/${id}`}>{state.competition.name}</Back>
      <header className="-mt-2 flex flex-col gap-1">
        <h1 className="text-pagina">Proponer fecha</h1>
        <p>{view.roundName}{rival && `, contra ${pairText(rival.names)}`}</p>
        {view.due && <p>Tenéis hasta el {view.due} para jugarlo.</p>}
      </header>
      {days.length > 0 ? <DateForm competitionId={id} fixtureId={fixture.id} days={days} /> : (
        <>
          <p>{view.date ? 'Este cruce ya tiene una fecha propuesta.' : 'Este cruce no admite fecha.'}</p>
          <Link href={view.date ? withOrigin(`/app/partidos/${view.date.matchId}`, id) : `/app/competiciones/${id}`} className="boton boton-principal self-start">Verlo</Link>
        </>
      )}
    </div>
  );
}
