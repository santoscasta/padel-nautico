import Link from 'next/link';
import { cn } from '@/lib/utils/cn';
import type { FixtureView, PairLine, SideView } from '@/lib/competitions/view';

/** Los dos nombres, uno debajo del otro: caben a 320 px y se leen igual en todas partes. */
export function PairNames({ pair, className }: { pair: PairLine; className?: string }) {
  return (
    <span className={cn('block min-w-0 [overflow-wrap:anywhere]', pair.retired && 'text-tinta-suave', className)}>
      <span className="block">{pair.names[0]}<span className="sr-only"> y</span></span>
      <span className="block">{pair.names[1]}</span>
      {pair.retired && <span className="block text-etiqueta">Retirada</span>}
    </span>
  );
}

export function Side({ side, passes }: { side: SideView; passes: boolean }) {
  if (!side.pair) return <p className="flex min-h-11 items-center text-tinta-suave">{side.text}</p>;
  return (
    <div className="flex min-h-11 items-center justify-between gap-2">
      <PairNames pair={side.pair} className={cn(side.won && 'font-bold')} />
      {side.won && <span className="flex-none bg-brote px-2 text-etiqueta font-semibold text-cesped-hondo">{passes ? 'Pasa' : 'Gana'}</span>}
    </div>
  );
}

type Props = { competitionId: string; fixture: FixtureView; bracket: boolean; compact?: boolean };

/** Un cruce: las dos parejas y en qué punto está. */
export function FixtureCard({ competitionId, fixture: f, bracket, compact = false }: Props) {
  const isMine = f.sides.some((s) => s.pair?.mine);
  return (
    <article className={cn('rounded-campo border-[1.5px] px-3 py-2 text-menor', isMine ? 'border-cesped bg-brote/40' : 'border-linea bg-blanco')}>
      {f.group && !compact && <p className="text-etiqueta text-tinta-suave">{f.group}</p>}
      <Side side={f.sides[0]} passes={bracket} />
      <div className="my-1 h-px bg-linea" aria-hidden="true" />
      <Side side={f.sides[1]} passes={bracket} />
      {!f.bye && !f.future && (
        <p className={cn('mt-2 border-t border-linea pt-2', f.done ? 'cifras text-base' : 'text-tinta-suave')}>
          {f.date ? f.date.when : f.state}
          {!f.done && <span className="block text-etiqueta text-tinta-suave">Hasta el {f.deadline}</span>}
        </p>
      )}
      {f.date && <Link href={`/app/partidos/${f.date.matchId}`} className="enlace inline-flex min-h-12 items-center">{f.date.todo === 'contestar' ? 'Contestar' : 'Ver el partido'}</Link>}
      {f.canPropose && <Link href={`/app/competiciones/${competitionId}/cruces/${f.id}`} className="enlace inline-flex min-h-12 items-center">Proponer fecha</Link>}
    </article>
  );
}
