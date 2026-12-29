import { formatLevelFine } from '@/lib/domain/level';
import type { Proposal } from '@/lib/domain/match';
import type { LevelChange } from '@/lib/domain/rating';
import { isFinishedSet, winnerOf } from '@/lib/domain/score';
import { fullName, shortName } from '@/lib/service/deps';
import { cn } from '@/lib/utils/cn';
import type { People } from '@/lib/view/match-view';

type Props = {
  title: string; proposal: Proposal; people: People; viewerId: string; full: boolean; friendly?: boolean; levels?: ReadonlyArray<LevelChange>;
};

export function ScoreCard({ title, proposal: p, people, viewerId, full, friendly = false, levels = [] }: Props) {
  const name = (id: string) => (id === viewerId ? 'Tú' : (full ? fullName : shortName)(people.get(id)));
  const winner = winnerOf(p.sets);
  const unfinished = p.sets.some((s) => !isFinishedSet(s));
  return (
    <section className="tarjeta flex flex-col gap-4 p-4">
      <h2 className="text-seccion">{title}</h2>
      <ul>
        {(['a', 'b'] as const).map((side) => (
          <li key={side} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-linea py-3">
            <p className={cn('min-w-0 flex-[1_1_7rem] text-menor', winner === side && 'font-bold')}>
              {p.teams[side].map((id) => <span key={id} className="block">{name(id)}</span>)}
              {winner === side && <span className="mt-1 inline-block bg-brote px-2 text-etiqueta font-semibold text-cesped-hondo">Ganan</span>}
            </p>
            <p className="flex flex-none">
              {p.sets.map((s, i) => (
                <span key={i} className={cn('cifras w-[1.4em] text-center text-hora', s[side] < s[side === 'a' ? 'b' : 'a'] && 'text-tinta-suave')}>
                  <span className="sr-only">Set {i + 1}: </span>{s[side]}<span className="sr-only">. </span>
                </span>
              ))}
            </p>
          </li>
        ))}
      </ul>
      {unfinished && <p className="text-menor text-tinta-suave">El último set se quedó sin terminar.</p>}
      {!winner && <p>{friendly ? 'Empate.' : 'Empate: no mueve el nivel.'}</p>}
      {winner && levels.length > 0 && (
        <div>
          <h3 className="mb-1 font-semibold">Cambio de nivel</h3>
          <ul>
            {levels.map((l) => (
              <li key={l.memberId} className="flex flex-wrap justify-between gap-x-4 border-t border-linea py-2">
                <span className="min-w-0">{name(l.memberId)}</span>
                <span className="cifras">{formatLevelFine(l.before)} → {formatLevelFine(l.after)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
