'use client';
import { useRef } from 'react';
import Link from 'next/link';
import { Count } from '@/components/shell/Nav';
import { useShowCurrent } from '@/components/ui/useShowCurrent';
import { cn } from '@/lib/utils/cn';

type Tab = Readonly<{ id: string; name: string; count: number }>;

export function AdminTabs({ tabs, selected }: { tabs: ReadonlyArray<Tab>; selected: string }) {
  const nav = useRef<HTMLElement>(null);
  useShowCurrent(nav, selected);
  return (
    <nav ref={nav} aria-label="Secciones de administración" className="dias lg:flex-col lg:self-start lg:overflow-visible">
      {tabs.map(({ id, name, count }) => (
        <Link
          key={id} href={`/app/admin?seccion=${id}`} aria-current={id === selected ? 'page' : undefined}
          className={cn('flex min-h-12 flex-none items-center gap-2 rounded-campo px-4 font-semibold', id === selected ? 'bg-tinta text-blanco' : 'bg-blanco hover:bg-cielo-suave')}
        >
          {name}{count > 0 && <Count n={count} label="pendientes" />}
        </Link>
      ))}
    </nav>
  );
}
