import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AdminTabs } from '@/components/admin/AdminTabs';
import { CompetitionsAdmin } from '@/components/admin/competitions/CompetitionsAdmin';
import { MemberSearch } from '@/components/admin/MemberSearch';
import { HoursForm } from '@/components/admin/HoursForm';
import { RequestCard } from '@/components/admin/RequestCard';
import { ReviewActions } from '@/components/admin/ReviewActions';
import { ScoreCard } from '@/components/match/ScoreCard';
import { Empty } from '@/components/ui/Notice';
import { formatLevel } from '@/lib/domain/level';
import { isPlayer } from '@/lib/domain/match';
import { capital, clockOf, dayOf, dayShort } from '@/lib/domain/time';
import { freshDeps, peopleIn, pendingForAdmin } from '@/lib/queries';
import { absencesFor } from '@/lib/view/absences';
import { requireActive } from '@/lib/session';
import type { Store } from '@/lib/store/types';

export const metadata: Metadata = { title: 'Administración' };

const SECTIONS = { solicitudes: 'Solicitudes', resultados: 'Resultados', socios: 'Socios', competiciones: 'Torneos y liga', horas: 'Horas de los turnos' } as const;
type Section = keyof typeof SECTIONS;
type Pending = Awaited<ReturnType<typeof pendingForAdmin>>;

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

type MembersProps = { store: Store; me: string; text: string; onlyAbsent: boolean; now: number };

async function Members({ store, me, text, onlyAbsent, now }: MembersProps) {
  const absences = await absencesFor(store, me, now);
  const found = onlyAbsent ? await store.getMembers([...absences.keys()]) : await store.searchMembers(text);
  const missed = (id: string) => absences.get(id)?.length ?? 0;
  const listed = onlyAbsent
    ? found.toSorted((a, b) => missed(b.id) - missed(a.id) || (a.lastName ?? '').localeCompare(b.lastName ?? '', 'es')) : found;
  return (
    <MemberSearch
      text={text} meId={me} onlyAbsent={onlyAbsent}
      members={listed.map(({ id, status, firstName, lastName, memberNumber, email, elo }) => ({
        id, status, firstName: firstName ?? '', lastName: lastName ?? '', memberNumber: memberNumber ?? '', email: email ?? '', level: elo === null ? null : formatLevel(elo),
        absences: absences.get(id) ?? [],
      }))}
    />
  );
}

export default async function AdminPage({ searchParams }: PageProps<'/app/admin'>) {
  const { member: me, isAdmin } = await requireActive();
  if (!isAdmin) notFound();
  const { seccion, q, ausencias } = await searchParams;
  const section: Section = typeof seccion === 'string' && Object.hasOwn(SECTIONS, seccion) ? (seccion as Section) : 'solicitudes';
  const { store, now } = await freshDeps();
  const pending = await pendingForAdmin(me.id);
  const counts: Partial<Record<Section, number>> = { solicitudes: pending.requests.length, resultados: pending.reviews.length, competiciones: pending.competitions };
  const text = typeof q === 'string' ? q.slice(0, 60) : '';

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-pagina">Administración</h1>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10">
        <AdminTabs selected={section} tabs={(Object.keys(SECTIONS) as Section[]).map((id) => ({ id, name: SECTIONS[id], count: counts[id] ?? 0 }))} />
        <section aria-labelledby="seccion" className="flex min-w-0 max-w-3xl flex-col gap-5">
          <h2 id="seccion" className="text-seccion">{SECTIONS[section]}</h2>
          {section === 'solicitudes' && <Requests store={store} requests={pending.requests} />}
          {section === 'resultados' && <Reviews store={store} reviews={pending.reviews} me={me.id} />}
          {section === 'socios' && (
            <Members store={store} me={me.id} text={text} onlyAbsent={ausencias === '1'} now={now()} />
          )}
          {section === 'competiciones' && <CompetitionsAdmin deps={await freshDeps()} me={me.id} />}
          {section === 'horas' && <HoursForm hours={await store.getHours()} />}
        </section>
      </div>
    </div>
  );
}
