'use client';
import { useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { useShowCurrent } from '@/components/ui/useShowCurrent';
import { capital, dateNumber, dayLong, weekdayOf, type Day } from '@/lib/domain/time';
import { cn } from '@/lib/utils/cn';
import { monthSpans } from '@/lib/view/calendar';
import { spokenCount } from '@/lib/view/day-state';

export type DayTile = Readonly<{ day: string; count: number; total: number; href: string }>;

/** `count`: los que encajan. Si no encaja ninguno pero los hay, se dice `total` con otro aspecto. */
export function DayFace({ day, today, count = 0, total = count }: { day: string; today: boolean; count?: number; total?: number }) {
  const shown = count || total;
  return (
    <>
      <span className="dia-semana">{today ? 'Hoy' : capital(weekdayOf(day).slice(0, 3))}</span>
      <span className="dia-numero cifras">{dateNumber(day)}</span>
      {shown > 0 && <span className={cn('dia-cuenta cifras', count === 0 && 'dia-ajena')}>{shown}<span className="dia-palabra"> {shown === 1 ? 'partido' : 'partidos'}</span></span>}
    </>
  );
}

/** Tira de días con el nombre de cada mes encima. Dentro van enlaces u opciones con la clase `dia`. */
export function Calendar({ days, selected, children }: { days: ReadonlyArray<Day>; selected: string; children: ReactNode }) {
  const strip = useRef<HTMLDivElement>(null);
  useShowCurrent(strip, selected);
  return (
    <div ref={strip} className="calendario" style={{ '--dias': days.length } as CSSProperties}>
      {monthSpans(days).map((m) => (
        <span key={m.key} aria-hidden="true" className="calendario-mes" style={{ gridColumn: `${m.from} / span ${m.length}` }}>{m.name}</span>
      ))}
      {children}
    </div>
  );
}

export const dayClass = (today: boolean, brief = false) => cn('dia', today && 'dia-hoy', brief && 'dia-breve');

/** Los días de Partidos. Se recorre también con las flechas. */
export function DayNav({ days, selected }: { days: ReadonlyArray<DayTile>; selected: string }) {
  const nav = useRef<HTMLElement>(null);

  const move = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    const links = [...(nav.current?.querySelectorAll('a') ?? [])];
    const target = links[links.indexOf(document.activeElement as HTMLAnchorElement) + step];
    if (!target) return;
    e.preventDefault();
    target.focus();
  };

  return (
    <nav ref={nav} aria-label="Días" onKeyDown={move}>
      <Calendar days={days.map((d) => d.day)} selected={selected}>
        {days.map(({ day, count, total, href }, i) => (
          <Link
            key={day} href={href} scroll={false} aria-current={day === selected ? 'date' : undefined}
            aria-label={`${i === 0 ? 'Hoy, ' : ''}${dayLong(day)}, ${spokenCount(count, total)}`} className={dayClass(i === 0)}
          >
            <DayFace day={day} today={i === 0} count={count} total={total} />
          </Link>
        ))}
      </Calendar>
    </nav>
  );
}
