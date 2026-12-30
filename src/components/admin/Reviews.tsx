/** Administración → Resultados. */
import Link from 'next/link';
import { ScoreCard } from '@/components/match/ScoreCard';
import { Empty } from '@/components/ui/Notice';
import { isPlayer, type Match } from '@/lib/domain/match';
import { capital, dayShort } from '@/lib/domain/time';
import { peopleIn } from '@/lib/queries';
import { shortName, type Deps } from '@/lib/service/deps';
import { withOrigin } from '@/lib/view/origin';
import { reviewOf, type Version } from '@/lib/view/review';
import { ReviewActions } from './ReviewActions';

/** Al navegador solo va lo que usa la hoja. */
const verdict = ({ label, score, versus, levels, still }: Version) => ({ label, score, versus, levels, still });

export async function Reviews({ deps, reviews, me }: { deps: Deps; reviews: ReadonlyArray<Match>; me: string }) {
  if (reviews.length === 0) return <Empty>No hay resultados en revisión.</Empty>;
  const people = await peopleIn(deps.store, reviews);
  const now = deps.now();
  return reviews.map((m) => {
    const review = reviewOf(m, people, now);
    if (!review) return null;
    const { summary, first, second } = review;
    return (
      <article key={m.id} className="flex flex-col gap-3">
        <div>
          <h3 className="text-seccion"><Link href={withOrigin(`/app/partidos/${m.id}`, 'admin')} className="enlace inline-flex min-h-12 items-center">{capital(dayShort(m.day))}, {m.time}</Link></h3>
          <p className="font-semibold">{summary}</p>
        </div>
        <div className="grid items-start gap-4 md:grid-cols-2">
          <ScoreCard title={`Versión de ${shortName(people.get(first.proposal.by))}`} proposal={first.proposal} people={people} viewerId="" full friendly={m.friendly} mismatch={first.mismatch} />
          <ScoreCard title={`Versión de ${shortName(people.get(second.proposal.by))}`} proposal={second.proposal} people={people} viewerId="" full friendly={m.friendly} mismatch={second.mismatch} />
        </div>
        <ReviewActions id={m.id} blocked={isPlayer(m, me)} first={verdict(first)} second={verdict(second)} />
      </article>
    );
  });
}
