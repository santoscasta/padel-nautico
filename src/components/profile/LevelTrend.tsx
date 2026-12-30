import Link from 'next/link';
import { formatLevelFine } from '@/lib/domain/level';
import { clockOf, dayCompact, dayOf } from '@/lib/domain/time';
import type { LevelEntry } from '@/lib/store/types';
import { trendOf } from '@/lib/view/progress';

const WORD = { gana: 'Ganaste', pierde: 'Perdiste', empata: 'Empate', ajuste: 'Ajuste de un administrador' } as const;
const SHOWN = 5;

/** Cómo se ha movido el nivel: la línea y, debajo, los últimos cambios. */
export function LevelTrend({ entries }: { entries: ReadonlyArray<LevelEntry> }) {
  const trend = trendOf(entries);
  return (
    <section className="tarjeta flex flex-col gap-3 p-5" aria-labelledby="evolucion">
      <div>
        <h2 id="evolucion" className="text-seccion">Evolución</h2>
        {trend && <p className="text-menor text-tinta-suave">{trend.text}</p>}
      </div>
      {trend && (
        <svg viewBox="-2 -6 104 112" preserveAspectRatio="none" className="h-24 w-full" aria-hidden="true">
          <polyline className="evolucion" points={trend.points.map((p) => `${p.x},${p.y}`).join(' ')} />
        </svg>
      )}
      <ul>
        {entries.slice(0, SHOWN).map((l) => {
          const inside = (
            <>
              <span><time dateTime={dayOf(l.createdAt)} title={clockOf(l.createdAt)} className="cifras mr-3">{dayCompact(dayOf(l.createdAt))}</time>{WORD[l.outcome]}</span>
              <span className="cifras">{formatLevelFine(l.before)} → {formatLevelFine(l.after)}</span>
            </>
          );
          const line = 'flex min-h-12 flex-wrap items-center justify-between gap-x-3 py-2';
          return (
            <li key={l.matchId ?? l.createdAt} className="border-t border-linea first:border-t-0">
              {l.matchId ? <Link href={`/app/partidos/${l.matchId}`} className={`${line} hover:underline`}>{inside}</Link> : <p className={line}>{inside}</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

