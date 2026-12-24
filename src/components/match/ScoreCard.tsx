import { formatLevelFine } from '@/lib/domain/level';
import type { Proposal } from '@/lib/domain/match';
import type { LevelChange } from '@/lib/domain/rating';
import { isFinishedSet, winnerOf } from '@/lib/domain/score';
import { fullName, shortName } from '@/lib/service/deps';
import { cn } from '@/lib/utils/cn';
import type { People } from '@/lib/view/match-view';

type Props = {
  title: string; proposal: Proposal; people: People; viewerId: string; full: boolean; levels?: ReadonlyArray<LevelChange>;
};

export function ScoreCard({ title, proposal: p, people, viewerId, full, levels = [] }: Props) {
  const name = (id: string) => (id === viewerId ? 'Tú' : (full ? fullName : shortName)(people.get(id)));
  const winner = winnerOf(p.sets);
  const unfinished = p.sets.some((s) => !isFinishedSet(s));
  return (
    <section className="tarjeta flex flex-col gap-4 p-4">
      <h2 className="text-seccion">{title}</h2>
      <table className="w-full table-fixed border-collapse">
        <caption className="sr-only">{title} por sets</caption>
        <thead className="text-etiqueta text-tinta-suave">
          <tr>
            <th scope="col"><span className="sr-only">Pareja</span></th>
            {p.sets.map((_, i) => <th key={i} scope="col" className="w-12 font-normal"><span className="sr-only">Set </span>{i + 1}</th>)}
          </tr>
        </thead>
        <tbody>
          {(['a', 'b'] as const).map((side) => (
            <tr key={side} className="border-t border-linea">
              <th scope="row" className={cn('py-3 pr-2 text-left text-menor', winner === side ? 'font-bold' : 'font-normal')}>
                {p.teams[side].map((id) => <span key={id} className="block break-words">{name(id)}</span>)}
                {winner === side && <span className="mt-1 inline-block bg-brote px-2 text-etiqueta font-semibold text-cesped-hondo">Ganan</span>}
              </th>
              {p.sets.map((s, i) => (
                <td key={i} className={cn('cifras text-center text-hora', s[side] < s[side === 'a' ? 'b' : 'a'] && 'text-tinta-suave')}>{s[side]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {unfinished && <p className="text-menor text-tinta-suave">El último set se quedó sin terminar.</p>}
      {!winner && <p>Empate: no mueve el nivel.</p>}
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
