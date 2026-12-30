import type { ReactNode } from 'react';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import { formatLevelFine } from '@/lib/domain/level';
import { clockOf, dayCompact, dayOf } from '@/lib/domain/time';
import type { LevelEntry } from '@/lib/store/types';
import { withOrigin } from '@/lib/view/origin';
import { periodOf, trendOf } from '@/lib/view/progress';

const WORD = { gana: 'Ganaste', pierde: 'Perdiste', empata: 'Empate', ajuste: 'Ajuste de un administrador' } as const;
const SHOWN = 5;
const LINE = 'flex min-h-12 flex-wrap items-center justify-between gap-x-3 py-2';

const Change = ({ entry: l }: { entry: LevelEntry }) => (
  <>
    <span><time dateTime={dayOf(l.createdAt)} title={clockOf(l.createdAt)} className="cifras mr-3">{dayCompact(dayOf(l.createdAt))}</time>{WORD[l.outcome]}</span>
    <span className="cifras">{formatLevelFine(l.before)} → {formatLevelFine(l.after)}</span>
  </>
);

/** Un partido lleva a su ficha; un ajuste abre su motivo ahí mismo. */
function Entry({ entry: l }: { entry: LevelEntry }): ReactNode {
  if (l.outcome !== 'ajuste') {
    return <Link href={withOrigin(`/app/partidos/${l.matchId}`, 'perfil')} className={`${LINE} hover:underline`}><Change entry={l} /></Link>;
  }
  // Los ajustes antiguos no guardaban el motivo.
  if (l.reason === null) return <><p className={LINE}><Change entry={l} /></p><p className="pb-3 text-menor text-tinta-suave">El motivo te llegó en un aviso.</p></>;
  return (
    <details className="plegado">
      <summary className={LINE}>
        <Change entry={l} />
        <span className="inline-flex min-h-8 basis-full items-center gap-1 text-menor font-semibold text-cesped">Ver el motivo<ChevronDown aria-hidden="true" size={18} /></span>
      </summary>
      <p className="pb-3">Motivo: {l.reason}</p>
    </details>
  );
}

const Entries = ({ entries }: { entries: ReadonlyArray<LevelEntry> }) => (
  <ul>
    {entries.map((l) => <li key={l.matchId ?? l.createdAt} className="border-t border-linea first:border-t-0"><Entry entry={l} /></li>)}
  </ul>
);

/** Cómo se ha movido el nivel: la línea, su periodo y los cambios, los más antiguos plegados. */
export function LevelTrend({ entries }: { entries: ReadonlyArray<LevelEntry> }) {
  const trend = trendOf(entries);
  const older = entries.slice(SHOWN);
  return (
    <section className="tarjeta flex flex-col gap-3 p-5" aria-labelledby="evolucion">
      <div>
        <h2 id="evolucion" className="text-seccion">Evolución</h2>
        {trend && <p className="text-menor text-tinta-suave">{trend.text}, {periodOf(entries)}.</p>}
      </div>
      {trend && (
        <svg viewBox="-2 -6 104 112" preserveAspectRatio="none" className="h-24 w-full" aria-hidden="true">
          <polyline className="evolucion" points={trend.points.map((p) => `${p.x},${p.y}`).join(' ')} />
        </svg>
      )}
      <div>
        <Entries entries={entries.slice(0, SHOWN)} />
        {older.length > 0 && (
          <details className="plegado group border-t border-linea">
            <summary className="flex min-h-12 items-center justify-between gap-3 font-semibold text-cesped">
              <span className="group-open:hidden">Ver los {entries.length} cambios</span>
              <span className="hidden group-open:inline">Ver solo los {SHOWN} últimos</span>
              <ChevronDown aria-hidden="true" />
            </summary>
            <Entries entries={older} />
          </details>
        )}
      </div>
    </section>
  );
}
