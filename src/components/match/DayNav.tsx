'use client';
import { useEffect, useRef, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { dateNumber, dayLong, weekdayOf } from '@/lib/domain/time';

export type DayTile = Readonly<{ day: string; count: number; href: string }>;

export function DayFace({ day, today, count }: { day: string; today: boolean; count?: number }) {
  return (
    <>
      <span className="text-etiqueta font-semibold uppercase">{today ? 'Hoy' : weekdayOf(day).slice(0, 3)}</span>
      <span className="cifras text-[1.5rem] leading-7">{dateNumber(day)}</span>
      {count !== undefined && <span className="cifras text-etiqueta">{count || '·'}</span>}
    </>
  );
}

/** Tira de días en móvil, columna en escritorio. Se recorre con las flechas. */
export function DayNav({ days, selected }: { days: ReadonlyArray<DayTile>; selected: string }) {
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const strip = nav.current;
    const current = strip?.querySelector<HTMLElement>('[aria-current]');
    if (strip && current) strip.scrollLeft = current.offsetLeft - strip.offsetLeft - 64;
  }, [selected]);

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
    <nav ref={nav} aria-label="Días" onKeyDown={move} className="dias relative lg:flex-col lg:overflow-visible">
      {days.map(({ day, count, href }, i) => (
        <Link
          key={day} href={href} scroll={false} aria-current={day === selected ? 'date' : undefined}
          aria-label={`${i === 0 ? 'Hoy, ' : ''}${dayLong(day)}, ${count === 1 ? '1 partido' : `${count} partidos`}`}
          className="dia lg:min-h-14 lg:w-full lg:flex-row lg:justify-between lg:px-4"
        >
          <DayFace day={day} today={i === 0} count={count} />
        </Link>
      ))}
    </nav>
  );
}
