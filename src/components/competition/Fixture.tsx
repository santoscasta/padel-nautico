import Link from 'next/link';
import { Trophy } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { withOrigin } from '@/lib/view/origin';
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

const WON = 'bg-brote px-2 text-etiqueta font-semibold text-cesped-hondo';

/** `won`: qué se dice de la pareja que gana. En la final va debajo de los nombres, para que se lea como el desenlace. */
function Side({ side, won, champions }: { side: SideView; won: string; champions: string | null }) {
  if (!side.pair) return <p className="flex min-h-11 items-center text-tinta-suave">{side.text}</p>;
  return (
    <div className="flex min-h-11 items-center justify-between gap-2">
      <div className="min-w-0">
        <PairNames pair={side.pair} className={cn(side.won && 'font-bold')} />
        {side.won && champions && <p className={cn(WON, 'my-1 inline-flex items-center gap-1')}><Trophy aria-hidden="true" size={16} className="flex-none" />{champions}</p>}
      </div>
      {side.won && !champions && <span className={cn(WON, 'flex-none')}>{won}</span>}
    </div>
  );
}

type Props = { competitionId: string; fixture: FixtureView; bracket: boolean; compact?: boolean };

/** Un cruce: las dos parejas y en qué punto está. */
export function FixtureCard({ competitionId, fixture: f, bracket, compact = false }: Props) {
  const won = bracket ? 'Pasa' : 'Gana';
  const isMine = f.sides.some((s) => s.pair?.mine);
  return (
    <article className={cn('rounded-campo border-[1.5px] px-3 py-2 text-menor', isMine ? 'border-cesped bg-brote/40' : 'border-linea bg-blanco')}>
      {f.group && !compact && <p className="text-etiqueta text-tinta-suave">{f.group}</p>}
      <Side side={f.sides[0]} won={won} champions={f.champions} />
      <div className="my-1 h-px bg-linea" aria-hidden="true" />
      <Side side={f.sides[1]} won={won} champions={f.champions} />
      {!f.bye && !f.future && (
        <p className={cn('mt-2 border-t border-linea pt-2', f.done ? 'cifras text-base' : 'text-tinta-suave')}>
          {f.date ? <><span className="block">{f.date.when}</span><span className="block font-semibold text-tinta">{f.date.text}</span></> : f.state}
          {f.due && <span className="block text-etiqueta text-tinta-suave">Hasta el {f.due}</span>}
        </p>
      )}
      {f.date && <Link href={withOrigin(`/app/partidos/${f.date.matchId}`, competitionId)} className="enlace inline-flex min-h-12 items-center">{f.date.answer === 'tuya' ? 'Contestar' : 'Ver el partido'}</Link>}
      {f.canPropose && <Link href={`/app/competiciones/${competitionId}/cruces/${f.id}`} className="enlace inline-flex min-h-12 items-center">Proponer fecha</Link>}
    </article>
  );
}
