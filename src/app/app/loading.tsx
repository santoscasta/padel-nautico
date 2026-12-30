'use client';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils/cn';

/** Partidos empieza a la izquierda; las demás pantallas van centradas. */
export default function Loading() {
  const home = usePathname() === '/app';
  return (
    <div className={cn('flex max-w-[640px] flex-col gap-5', !home && 'mx-auto w-full')} role="status">
      <span className="sr-only">Cargando…</span>
      <div className="silueta h-20" />
      <div className="silueta h-21" />
      <div className="silueta h-9 w-60" />
      <div className="tarjeta flex flex-col gap-3 p-4">
        <div className="flex justify-between"><div className="silueta h-9 w-32" /><div className="silueta h-8 w-24" /></div>
        <div className="silueta h-5 w-44" />
        <div className="silueta h-36" />
      </div>
    </div>
  );
}
