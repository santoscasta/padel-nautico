'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarCheck, CircleUserRound, Search, SquarePlus } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

const ITEMS = [
  { href: '/app', text: 'Partidos', Icon: Search, on: (p: string) => p === '/app' || (/^\/app\/partidos\//.test(p) && p !== '/app/partidos/nuevo') },
  { href: '/app/partidos/nuevo', text: 'Crear', Icon: SquarePlus, on: (p: string) => p === '/app/partidos/nuevo' },
  { href: '/app/mis-partidos', text: 'Mis partidos', Icon: CalendarCheck, on: (p: string) => p === '/app/mis-partidos' },
  { href: '/app/perfil', text: 'Perfil', Icon: CircleUserRound, on: (p: string) => p.startsWith('/app/perfil') },
] as const;

export function BottomNav() {
  const path = usePathname();
  return (
    <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-40 border-t border-linea bg-blanco pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto grid max-w-xl grid-cols-4">
        {ITEMS.map(({ href, text, Icon, on }) => {
          const active = on(path);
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
  const path = usePathname();
  return (
    <nav aria-label="Principal" className="hidden flex-1 lg:block">
      <ul className="flex items-center gap-1">
        {ITEMS.filter((i) => i.text !== 'Crear').map(({ href, text, on }) => (
          <li key={href}><Link href={href} aria-current={on(path) ? 'page' : undefined} className={topLink(on(path))}>{text}</Link></li>
        ))}
        {admin && (
          <li>
            <Link href="/app/admin" aria-current={path === '/app/admin' ? 'page' : undefined} className={topLink(path === '/app/admin')}>
              Administración{admin.pending > 0 && <Count n={admin.pending} label="pendientes" />}
            </Link>
          </li>
        )}
        <li className="ml-auto"><Link href="/app/partidos/nuevo" className="boton boton-oro min-h-12">Crear partido</Link></li>
      </ul>
    </nav>
  );
}

export function Count({ n, label }: { n: number; label: string }) {
  return (
    <span className="cifras inline-grid min-h-6 min-w-6 place-items-center rounded-full bg-oro px-1.5 text-etiqueta text-tinta">
      {n > 99 ? '99+' : n}<span className="sr-only"> {label}</span>
    </span>
  );
}
