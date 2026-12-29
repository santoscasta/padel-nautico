import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AdminTabs } from '@/components/admin/AdminTabs';
import { CompetitionsAdmin } from '@/components/admin/competitions/CompetitionsAdmin';
import { MemberSearch, Team, type MemberView } from '@/components/admin/MemberSearch';
import { HoursForm } from '@/components/admin/HoursForm';
import { RequestCard } from '@/components/admin/RequestCard';
import { ReviewActions } from '@/components/admin/ReviewActions';
import { ScoreCard } from '@/components/match/ScoreCard';
import { Empty } from '@/components/ui/Notice';
import { formatLevel } from '@/lib/domain/level';
import { isPlayer } from '@/lib/domain/match';
import { can, type Permission } from '@/lib/domain/roles';
import { capital, clockOf, dayOf, dayShort } from '@/lib/domain/time';
import { freshDeps, peopleIn, pendingFor } from '@/lib/queries';
import { absencesFor } from '@/lib/view/absences';
import { activeStaff, roleOf, type Deps } from '@/lib/service/deps';
import { requireActive } from '@/lib/session';
import type { Member, Store } from '@/lib/store/types';

export const metadata: Metadata = { title: 'Administración' };

const SECTIONS = {
  solicitudes: { name: 'Solicitudes', needs: 'altas' },
  resultados: { name: 'Resultados', needs: 'resultados' },
  socios: { name: 'Socios', needs: 'socios' },
  equipo: { name: 'Equipo', needs: 'cargos' },
  competiciones: { name: 'Torneos y liga', needs: 'torneos' },
  horas: { name: 'Horas de los turnos', needs: 'horas' },
} as const satisfies Record<string, { name: string; needs: Permission }>;
type Section = keyof typeof SECTIONS;
type Pending = Awaited<ReturnType<typeof pendingFor>>;

const memberView = (deps: Deps, absences: Awaited<ReturnType<typeof absencesFor>>) => (m: Member): MemberView => ({
  id: m.id, status: m.status, role: roleOf(deps, m, m.email),
  firstName: m.firstName ?? '', lastName: m.lastName ?? '', memberNumber: m.memberNumber ?? '', email: m.email ?? '',
  level: m.elo === null ? null : formatLevel(m.elo), absences: absences.get(m.id) ?? [],
});

async function Requests({ store, requests }: { store: Store; requests: Pending['requests'] }) {
  if (requests.length === 0) return <Empty>No hay solicitudes pendientes.</Empty>;
  const uses = await store.numbersInUse(requests.flatMap((r) => r.memberNumber ?? []));
  return requests.map((r) => (
    <RequestCard key={r.id} request={{
      id: r.id, name: `${r.firstName} ${r.lastName}`, number: r.memberNumber ?? '', email: r.email ?? '',
      date: `${dayShort(dayOf(r.requestedAt))}, ${clockOf(r.requestedAt)}`, repeated: (uses[r.memberNumber ?? ''] ?? 0) > 1,
    }} />
  ));
}

async function Reviews({ store, reviews, me }: { store: Store; reviews: Pending['reviews']; me: string }) {
  if (reviews.length === 0) return <Empty>No hay resultados en revisión.</Empty>;
  const people = await peopleIn(store, reviews);
  return reviews.map((m) => m.proposal && m.counter && (
    <article key={m.id} className="flex flex-col gap-3">
      <h3 className="text-seccion"><Link href={`/app/partidos/${m.id}`} className="enlace">{capital(dayShort(m.day))}, {m.time}</Link></h3>
      <div className="grid items-start gap-4 md:grid-cols-2">
        <ScoreCard title="Primera versión" proposal={m.proposal} people={people} viewerId="" full />
        <ScoreCard title="Segunda versión" proposal={m.counter} people={people} viewerId="" full />
      </div>
      <ReviewActions id={m.id} blocked={isPlayer(m, me)} />
    </article>
  ));
}

type MembersProps = { deps: Deps; me: string; text: string; onlyAbsent: boolean; canName: boolean };

async function Members({ deps, me, text, onlyAbsent, canName }: MembersProps) {
  const { store } = deps;
  const absences = await absencesFor(store, me, deps.now());
  const found = onlyAbsent ? await store.getMembers([...absences.keys()]) : await store.searchMembers(text);
  const missed = (id: string) => absences.get(id)?.length ?? 0;
  const listed = onlyAbsent
    ? found.toSorted((a, b) => missed(b.id) - missed(a.id) || (a.lastName ?? '').localeCompare(b.lastName ?? '', 'es')) : found;
  return <MemberSearch text={text} meId={me} onlyAbsent={onlyAbsent} canName={canName} members={listed.map(memberView(deps, absences))} />;
}

async function TeamSection({ deps, me }: { deps: Deps; me: string }) {
  const [team, absences] = await Promise.all([activeStaff(deps), absencesFor(deps.store, me, deps.now())]);
  return <Team meId={me} members={team.map(memberView(deps, absences))} />;
}

export default async function AdminPage({ searchParams }: PageProps<'/app/admin'>) {
  const { member: me, role } = await requireActive();
  const { seccion, q, ausencias } = await searchParams;
  const allowed = (Object.keys(SECTIONS) as Section[]).filter((id) => can(role, SECTIONS[id].needs));
  if (allowed.length === 0) notFound();
  const section = allowed.find((id) => id === seccion) ?? allowed[0];
  const deps = await freshDeps();
  const { store } = deps;
  const pending = await pendingFor(role);
  const counts: Partial<Record<Section, number>> = { solicitudes: pending.requests.length, resultados: pending.reviews.length, competiciones: pending.competitions };
  const text = typeof q === 'string' ? q.slice(0, 60) : '';

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-pagina">Administración</h1>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10">
        <AdminTabs selected={section} tabs={allowed.map((id) => ({ id, name: SECTIONS[id].name, count: counts[id] ?? 0 }))} />
        <section aria-labelledby="seccion" className="flex min-w-0 max-w-3xl flex-col gap-5">
          <h2 id="seccion" className="text-seccion">{SECTIONS[section].name}</h2>
          {section === 'solicitudes' && <Requests store={store} requests={pending.requests} />}
          {section === 'resultados' && <Reviews store={store} reviews={pending.reviews} me={me.id} />}
          {section === 'socios' && (
            <Members deps={deps} me={me.id} text={text} onlyAbsent={ausencias === '1'} canName={can(role, 'cargos')} />
          )}
          {section === 'equipo' && <TeamSection deps={deps} me={me.id} />}
          {section === 'competiciones' && <CompetitionsAdmin deps={deps} me={me.id} />}
          {section === 'horas' && <HoursForm hours={await store.getHours()} />}
        </section>
      </div>
    </div>
  );
}
