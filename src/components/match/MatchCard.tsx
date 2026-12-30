import Link from 'next/link';
import { ChevronRight, Lock } from 'lucide-react';
import { seatFits, SEATS, type Gender, type Seat } from '@/lib/domain/match';
import { cn } from '@/lib/utils/cn';
import type { MatchView } from '@/lib/view/match-view';
import { factsOf } from '@/lib/view/facts';
import { CourtLine } from './CourtLine';
import { freeSeatLabel, Pista } from './Pista';
import { Tag } from './Tag';

/** Qué puede hacer desde la tarjeta quien mira. */
export type CardAction = 'unirse' | 'esperar' | 'en-espera' | null;
const LINK = { unirse: 'Ver partido', esperar: 'Lista de espera', 'en-espera': 'Estás en espera', ver: 'Ver partido' } as const;
type Props = { match: MatchView; action?: CardAction; gender?: Gender; title?: string };

export function MatchCard({ match: m, action = null, gender = 'nd', title }: Props) {
  const href = `/app/partidos/${m.id}`;
  const canTake = (seat: Seat) => !m.seats[seat - 1] && (!m.mixed || seatFits('mixto', seat, gender));
  const first = action === 'unirse' ? SEATS.find(canTake) : undefined;
  return (
    <article className="tarjeta relative flex flex-col gap-3 p-4 transition-transform duration-150 has-[h3_a:active]:scale-[0.995]">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <h3 className={cn('cifras', title ? 'text-hora' : 'text-dato')}>
          <Link href={href} className="after:absolute after:inset-0 after:rounded-tarjeta focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-offset-2 focus-visible:after:outline-rio">
            {title ?? m.time}<wbr /><span className="inline-block text-seccion text-tinta-suave"><span aria-hidden="true">–</span><span className="sr-only"> a </span>{m.end}</span><span className="sr-only">, ver partido</span>
          </Link>
        </h3>
        <Tag tag={m.tag} className="flex-none" />
      </div>
      <p className="-mt-1 flex flex-wrap items-center gap-x-2">
        {m.visibility === 'privado' && <span className="inline-flex items-center gap-1 font-semibold"><Lock aria-hidden="true" size={16} />Privado</span>}
        {m.range && <strong>{m.range}</strong>}
        <span className="text-tinta-suave">{factsOf(m).join(' · ')}</span>
      </p>
      <Pista
        seats={m.seats} mixed={m.mixed}
        free={action === 'unirse' ? (seat) => (canTake(seat) ? { href: `${href}?plaza=${seat}`, label: `${freeSeatLabel(m.seats, seat)}, a las ${m.time}` } : null) : undefined}
      />
      <div className="mt-auto flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-2">
        {m.court ? <CourtLine court={m.court} /> : <span />}
        {first && <Link href={`${href}?plaza=${first}`} className="boton boton-principal boton-breve relative z-10" aria-label={`Unirme al partido de las ${m.time}${m.range ? `, ${m.range.toLowerCase()}` : ''}`}>Unirme</Link>}
        {!first && (
          <span aria-hidden="true" className="inline-flex items-center gap-1 font-semibold text-cesped">
            {m.mine ? 'Juegas tú' : LINK[action ?? 'ver']}<ChevronRight size={20} />
          </span>
        )}
        {(m.mine || action === 'en-espera') && <span className="sr-only">{m.mine ? 'Juegas tú.' : 'Estás en la lista de espera.'}</span>}
      </div>
    </article>
  );
}
