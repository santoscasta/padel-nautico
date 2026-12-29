import Link from 'next/link';
import { Lock } from 'lucide-react';
import { seatFits, type Gender } from '@/lib/domain/match';
import type { MatchView } from '@/lib/view/match-view';
import { freeSeatLabel, Pista } from './Pista';
import { Tag } from './Tag';

type Props = { match: MatchView; canJoin?: boolean; gender?: Gender; preview?: boolean; title?: string };

export function MatchCard({ match: m, canJoin = false, gender = 'nd', preview = false, title }: Props) {
  const href = `/app/partidos/${m.id}`;
  const heading = title ?? m.time;
  const Title = preview ? 'h2' : 'h3';
  const facts = [m.range, m.kind, m.friendly && 'Amistoso'].filter(Boolean).join(' · ');
  return (
    <article className="tarjeta relative flex flex-col gap-3 py-4 transition-transform duration-150 has-[h3_a:active]:scale-[0.995]">
      <div className="flex flex-wrap items-start justify-between gap-2 pl-4">
        <Title className="cifras text-hora">
          {preview ? heading : (
            <Link href={href} className="after:absolute after:inset-0 after:rounded-tarjeta focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-offset-2 focus-visible:after:outline-rio">
              {heading}<span className="sr-only">, ver partido</span>
            </Link>
          )}
        </Title>
        <Tag tag={m.tag} className="ml-auto flex-none" />
      </div>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 text-menor text-tinta-suave">
        {m.mine && !preview && <strong className="text-cesped">Juegas tú</strong>}
        {m.visibility === 'privado' && <span className="inline-flex items-center gap-1"><Lock aria-hidden="true" size={16} />Privado</span>}
        {facts && <span>{facts}</span>}
        {m.court && <span>{m.court}</span>}
      </p>
      <div className="px-3">
        <Pista
          seats={m.seats} mixed={m.mixed}
          free={canJoin ? (seat) => (!m.mixed || seatFits('mixto', seat, gender)
            ? { href: `${href}?plaza=${seat}`, label: freeSeatLabel(m.seats, seat) } : null) : undefined}
        />
      </div>
    </article>
  );
}
