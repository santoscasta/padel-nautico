import { Enroll } from '@/components/competition/Enroll';
import { MyPairCard, Proposal } from '@/components/competition/MyPair';
import { PairNames } from '@/components/competition/Fixture';
import { Banner } from '@/components/ui/Notice';
import { formatLevel } from '@/lib/domain/level';
import type { CompetitionState, Pair } from '@/lib/domain/competition/types';
import { appUrl } from '@/lib/env';
import { shortName, type Deps } from '@/lib/service/deps';
import { suitablePartners } from '@/lib/service/pairs';
import type { Member } from '@/lib/store/types';
import { isClosed, myPair, pairLine, pairsWith, proposalsFor } from '@/lib/competitions/view';
import type { People } from '@/lib/view/match-view';

type Props = { deps: Deps; state: CompetitionState; people: People; me: Member };

function PairList({ title, pairs, people, me }: { title: string; pairs: ReadonlyArray<Pair>; people: People; me: string }) {
  if (pairs.length === 0) return null;
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h2 className="text-seccion">{title}</h2>
      <ul className="tarjeta px-4 py-1 sm:columns-2 sm:gap-8">
        {pairs.map((p) => {
          const line = pairLine(p, people, me);
          return <li key={p.id} className="break-inside-avoid border-t border-linea py-3 first:border-t-0 sm:border-t-0"><PairNames pair={line} className={line.mine ? 'font-semibold' : undefined} /></li>;
        })}
      </ul>
    </section>
  );
}

/** Ficha en inscripción. Las propuestas sin aceptar solo las ven sus dos personas. */
export async function Registration({ deps, state, people, me }: Props) {
  const { id, name, maxPairs } = state.competition;
  const closed = isClosed(state, deps.now());
  const mine = myPair(state, people, me.id);
  const sealed = mine?.status === 'inscrita' || mine?.status === 'reserva';
  const enrolled = pairsWith(state, 'inscrita');
  const enrolling = !mine && !closed;
  const [partners, saved, muted] = await Promise.all([
    enrolling ? suitablePartners(deps, me.id, state) : [],
    enrolling ? deps.store.social.companions(me.id) : [],
    deps.store.social.mutes(me.id),
  ]);
  const url = mine?.code ? `${appUrl()}/app/competiciones/${id}/pareja/${mine.code}` : null;
  return (
    <>
      {closed && <Banner>La inscripción se ha cerrado. Los cruces saldrán aquí cuando se publiquen.</Banner>}
      {!closed && !sealed && proposalsFor(state, people, me.id, muted).map((p) => <Proposal key={p.pairId} id={id} {...p} />)}
      {mine && (sealed || !closed) && (
        <MyPairCard id={id} pair={mine} share={url ? { url, text: `¿Jugamos juntos ${name}, de Pádel Náutico? Acéptalo aquí: ${url}` } : null} />
      )}
      {enrolling && (
        <Enroll id={id} hasSaved={saved.length > 0} needsLevel={me.elo === null} partners={partners.map((p) => ({ id: p.id, name: shortName(p), hint: p.elo === null ? undefined : `Nivel ${formatLevel(p.elo)}` }))} />
      )}
      <p className="cifras text-hora">{enrolled.length} de {maxPairs} parejas</p>
      <PairList title="Parejas" pairs={enrolled} people={people} me={me.id} />
      <PairList title="En reserva" pairs={pairsWith(state, 'reserva')} people={people} me={me.id} />
    </>
  );
}
