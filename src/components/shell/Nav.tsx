'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, CalendarCheck, CircleUserRound, Search, SquarePlus } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { bottomTab, sectionOf } from '@/lib/view/nav';

const ITEMS = [
  { href: '/app', text: 'Partidos', Icon: Search, section: 'partidos' },
  { href: '/app/partidos/nuevo', text: 'Crear', Icon: SquarePlus, section: 'crear' },
  { href: '/app/mis-partidos', text: 'Mis partidos', Icon: CalendarCheck, section: 'mis-partidos' },
  { href: '/app/perfil', text: 'Perfil', Icon: CircleUserRound, section: 'perfil' },
] as const;

export function BottomNav() {
  const current = bottomTab(usePathname());
  return (
    <nav aria-label="Principal" className="barra-inferior fixed inset-x-0 bottom-0 z-40 border-t border-linea bg-blanco pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto grid max-w-xl grid-cols-4">
        {ITEMS.map(({ href, text, Icon, section }) => {
          const active = section === current;
          return (
            <li key={href}>
              <Link
                href={href} aria-current={active ? 'page' : undefined}
                className={cn('flex min-h-16 flex-col items-center justify-center gap-0.5 border-t-3 px-0.5 text-center text-[length:min(var(--text-etiqueta),4.6vw)] leading-tight font-semibold',
                  active ? 'border-cesped text-cesped' : 'border-transparent text-tinta-suave hover:text-tinta')}
              >
                <Icon aria-hidden="true" size={24} />{text}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

const topLink = (active: boolean) => cn('flex min-h-12 items-center gap-2 border-b-3 px-3 font-semibold text-blanco',
  active ? 'border-oro' : 'border-transparent hover:border-blanco');

export function TopNav({ admin }: { admin: { pending: number } | null }) {
  const current = sectionOf(usePathname());
  return (
    <nav aria-label="Principal" className="hidden flex-1 lg:block">
      <ul className="flex items-center gap-1">
        {ITEMS.filter((i) => i.section !== 'crear').map(({ href, text, section }) => (
          <li key={href}><Link href={href} aria-current={section === current ? 'page' : undefined} className={topLink(section === current)}>{text}</Link></li>
        ))}
        {admin && (
          <li>
            <Link href="/app/admin" aria-current={current === 'admin' ? 'page' : undefined} className={topLink(current === 'admin')}>
              Administración{admin.pending > 0 && <Count n={admin.pending} label="pendientes" />}
            </Link>
          </li>
        )}
        <li className={cn('ml-auto border-y-3 border-transparent py-1', current === 'crear' && 'border-b-oro')}>
          <Link href="/app/partidos/nuevo" aria-current={current === 'crear' ? 'page' : undefined} className="boton boton-oro min-h-12">Crear partido</Link>
        </li>
      </ul>
    </nav>
  );
}

export function NoticesLink({ unread }: { unread: number }) {
  const active = sectionOf(usePathname()) === 'avisos';
  return (
    <Link
      href="/app/avisos" aria-current={active ? 'page' : undefined}
      className={cn('relative ml-auto grid size-12 place-items-center border-y-3 border-transparent text-blanco lg:ml-0', active ? 'border-b-oro' : 'rounded-campo hover:bg-cesped-hondo')}
    >
      <Bell aria-hidden="true" size={26} />
      <span className="sr-only">Avisos</span>
      {unread > 0 && <span className="absolute right-0 top-0"><Count n={unread} label="sin leer" /></span>}
    </Link>
  );
}

export function Count({ n, label }: { n: number; label: string }) {
  return (
    <span className="cifras inline-grid min-h-6 min-w-6 place-items-center rounded-full bg-oro px-1.5 text-etiqueta text-tinta">
      {n > 99 ? '99+' : n}<span className="sr-only"> {label}</span>
    </span>
  );
}
