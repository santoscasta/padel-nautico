'use client';
import { useRef } from 'react';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import { Count } from '@/components/shell/Nav';
import { cn } from '@/lib/utils/cn';

type Tab = Readonly<{ id: string; name: string; count: number }>;
type Props = { tabs: ReadonlyArray<Tab>; selected: string };

const word = (n: number): string => (n === 1 ? 'pendiente' : 'pendientes');

function TabLink({ tab: { id, name, count }, selected, onClick }: { tab: Tab; selected: string; onClick?: () => void }) {
  const isCurrent = id === selected;
  return (
    <Link
      href={`/app/admin?seccion=${id}`} onClick={onClick} aria-current={isCurrent ? 'page' : undefined}
      className={cn('flex min-h-12 items-center gap-2 rounded-campo px-4 font-semibold', isCurrent ? 'bg-tinta text-blanco' : 'bg-blanco hover:bg-cielo-suave')}
    >
      {name}{count > 0 && <Count n={count} label={word(count)} />}
    </Link>
  );
}

/** En el móvil, un desplegable con todas las secciones: ninguna queda escondida y no aparta el contenido. */
function Picker({ tabs, selected }: Props) {
  const box = useRef<HTMLDetailsElement>(null);
  const total = tabs.reduce((sum, t) => sum + t.count, 0);
  const close = () => {
    if (!box.current) return;
    box.current.open = false;
    // El enlace elegido deja de verse: el foco no se puede quedar en él.
    box.current.querySelector('summary')?.focus();
  };
  return (
    <details ref={box} className="plegado tarjeta lg:hidden">
      <summary className="grid min-h-14 grid-cols-[1fr_auto_auto] items-center gap-x-3 gap-y-1 px-4 py-2 max-[23rem]:grid-cols-[1fr_auto]">
        <span className="min-w-0">
          <span className="block text-menor text-tinta-suave">Secciones</span>
          <span className="block break-words font-semibold">{tabs.find((t) => t.id === selected)?.name}</span>
        </span>
        {total > 0 && <span className="banderola tono-oro max-[23rem]:col-start-1 max-[23rem]:row-start-2 max-[23rem]:justify-self-start">{total} {word(total)}</span>}
        <ChevronDown aria-hidden="true" className="max-[23rem]:col-start-2 max-[23rem]:row-start-1" />
      </summary>
      <ul className="flex flex-col gap-1 border-t border-linea p-2">
        {tabs.map((t) => <li key={t.id}><TabLink tab={t} selected={selected} onClick={close} /></li>)}
      </ul>
    </details>
  );
}

export function AdminTabs({ tabs, selected }: Props) {
  return (
    <nav aria-label="Secciones de administración" className="min-w-0 lg:self-start">
      <Picker tabs={tabs} selected={selected} />
      <ul className="hidden flex-col gap-2 lg:flex">
        {tabs.map((t) => <li key={t.id}><TabLink tab={t} selected={selected} /></li>)}
      </ul>
    </nav>
  );
}
