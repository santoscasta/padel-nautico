import type { Metadata } from 'next';
import Link from 'next/link';
import { joinBlock } from '@/lib/domain/access';
import { notFound } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { PushPrompt } from '@/components/push/PushPrompt';
import { ScoreCard } from '@/components/match/ScoreCard';
import { Banner } from '@/components/ui/Notice';
import { levelOf } from '@/lib/domain/level';
import { isPlayer, SEATS } from '@/lib/domain/match';
import { capital, dayLong } from '@/lib/domain/time';
import { freshDeps, peopleIn } from '@/lib/queries';
import { canSee } from '@/lib/service/matches';
import { pushKeys } from '@/lib/service/push';
import { requireActive } from '@/lib/session';
import { detailOf } from './detail';
import { MatchPanel } from './MatchPanel';

export const metadata: Metadata = { title: 'Partido' };

const one = (v: string | string[] | undefined): string | null => (typeof v === 'string' ? v : null);
const UUID = /^[0-9a-f-]{36}$/i;

export default async function MatchPage({ params, searchParams }: PageProps<'/app/partidos/[id]'>) {
  const { member: me, isAdmin } = await requireActive();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const deps = await freshDeps();
  const { store, now: clock } = deps;
  const match = UUID.test(id) ? await store.getMatch(id) : null;
  const code = one(query.c);
  if (!match || !canSee(match, { id: me.id, isAdmin }, code)) notFound();

  const now = clock();
  const inside = isPlayer(match, me.id);
  const [people, mine, hours, taken, levels] = await Promise.all([
    peopleIn(store, [match]), store.listForMember(me.id), store.getHours(), store.courtsTaken(match.day),
    inside && match.status === 'cerrado' ? store.levelsIn([match.id]) : [],
  ]);
  const block = inside ? null : joinBlock(
    match, { id: me.id, elo: me.elo, level: me.elo === null ? null : levelOf(me.elo), gender: me.gender },
    { now, busyThatDay: mine.some((m) => m.day === match.day && m.id !== match.id), hasLink: code === match.code },
  );
  const detail = detailOf({ match, people, me, isAdmin, now, block, code, hours, taken });
  const wanted = SEATS.find((s) => String(s) === one(query.plaza) && !detail.view.seats[s - 1]) ?? null;
  const publicKey = inside && detail.editable ? (await pushKeys(deps)).publicKey : null;
  const showScores = inside || isAdmin;

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5 lg:max-w-none">
      <Link href={`/app?dia=${match.day}`} className="enlace inline-flex min-h-12 items-center gap-1 self-start">
        <ChevronLeft aria-hidden="true" size={20} />Partidos
      </Link>
      {query.creado && inside && <Banner tone="bien" role="status">Partido creado. Compártelo para completar los cuatro.</Banner>}
      {publicKey && <PushPrompt memberId={me.id} publicKey={publicKey} />}
      <MatchPanel detail={detail} title={capital(dayLong(match.day))} initialSeat={detail.step.do === 'unirse' ? wanted : null}>
        {match.final && <ScoreCard title="Resultado" proposal={match.final} people={people} viewerId={me.id} full={inside || isAdmin} levels={levels} />}
        {!match.final && showScores && match.proposal && (
          <ScoreCard title={match.counter ? 'Primera versión' : 'Resultado apuntado'} proposal={match.proposal} people={people} viewerId={me.id} full />
        )}
        {!match.final && showScores && match.counter && <ScoreCard title="La otra versión" proposal={match.counter} people={people} viewerId={me.id} full />}
      </MatchPanel>
    </div>
  );
}
