'use client';
import type { KeyboardEvent, ReactNode } from 'react';
import Link from 'next/link';

/** Un enlace no hace caso a la barra espaciadora, pero un interruptor sí debe hacerlo. */
export function pressWithSpace(e: KeyboardEvent<HTMLAnchorElement>) {
  if (e.key !== ' ') return;
  e.preventDefault();
  if (!e.repeat) e.currentTarget.click();
}

/** Interruptor que guarda su estado en la dirección. */
export function SwitchLink({ href, on, children }: { href: string; on: boolean; children: ReactNode }) {
  return (
    <Link
      href={href} scroll={false} role="switch" aria-checked={on} onKeyDown={pressWithSpace}
      className="flex min-h-12 items-center gap-3 self-start font-semibold"
    >
      <span className="interruptor" aria-hidden="true" />{children}
    </Link>
  );
}
