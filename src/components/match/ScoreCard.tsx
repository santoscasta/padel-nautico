import { CircleAlert } from 'lucide-react';
import { formatLevelFine } from '@/lib/domain/level';
import type { Proposal } from '@/lib/domain/match';
import type { LevelChange } from '@/lib/domain/rating';
import { isFinishedSet, winnerOf } from '@/lib/domain/score';
import { fullName, shortName } from '@/lib/service/deps';
import { cn } from '@/lib/utils/cn';
import { whyLevel } from '@/lib/view/level-why';
import type { People } from '@/lib/view/match-view';
import type { Mismatch } from '@/lib/view/review';

type Props = {
  title: string; proposal: Proposal; people: People; viewerId: string; full: boolean; friendly?: boolean; levels?: ReadonlyArray<LevelChange>;
  /** En qué no coincide con la otra versión. Solo al decidir un resultado sin acuerdo. */
  mismatch?: Mismatch | null;
};

export function ScoreCard({ title, proposal: p, people, viewerId, full, friendly = false, levels = [], mismatch = null }: Props) {
  const name = (id: string) => (id === viewerId ? 'Tú' : (full ? fullName : shortName)(people.get(id)));
  const winner = winnerOf(p.sets);
  const differs = (i: number): boolean => mismatch?.sets.includes(i) ?? false;
  const why = whyLevel(levels, p.teams, viewerId);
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
                <span key={i} className={cn('cifras w-[1.4em] text-center text-hora', differs(i)
                  ? 'bg-oro underline decoration-2 underline-offset-4' : s[side] < s[side === 'a' ? 'b' : 'a'] && 'text-tinta-suave')}>
                  <span className="sr-only">Set {i + 1}{differs(i) && ', no coincide'}: </span>{s[side]}<span className="sr-only">. </span>
                </span>
              ))}
            </p>
          </li>
        ))}
      </ul>
      {mismatch && <p className="flex items-start gap-2 font-semibold"><CircleAlert aria-hidden="true" size={20} className="mt-0.5 flex-none" />{mismatch.text}</p>}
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
          {why && <p className="mt-2 text-menor">{why}</p>}
        </div>
      )}
    </section>
  );
}
