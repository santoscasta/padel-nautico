import type { ReactNode } from 'react';
import Link from 'next/link';
import { signOut } from '@/app/actions/session';
import { Brand, River } from '@/components/brand/Brand';

/** Pantallas de fuera de la app: alta, nivel, privacidad y enlace compartido. */
export function Plain({ children, session = false }: { children: ReactNode; session?: boolean }) {
  return (
    <>
      <header className="sobre-cesped bg-cesped-hondo">
        <div className="mx-auto flex min-h-14 max-w-xl items-center px-4"><Link href="/" aria-label="Pádel Náutico, inicio"><Brand /></Link></div>
      </header>
      <River />
      <main className="mx-auto flex max-w-xl flex-col gap-6 px-4 py-8">{children}</main>
      <footer className="mx-auto flex max-w-xl flex-wrap items-center gap-x-6 px-4 pb-10">
        <Link href="/privacidad" className="enlace inline-flex min-h-12 items-center">Privacidad</Link>
        {session && <form action={signOut}><button className="enlace min-h-12">Salir</button></form>}
      </footer>
    </>
  );
}
