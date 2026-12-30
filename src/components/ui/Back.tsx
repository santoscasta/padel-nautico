'use client';
import type { MouseEvent } from 'react';
import { useRouter } from 'next/navigation';
import { BackLink } from './BackLink';

/** Vuelve a la pantalla anterior; si se entró directamente aquí, va a `href`. La app instalada no tiene botón «atrás». */
export function Back({ href, children = 'Volver' }: { href: string; children?: string }) {
  const router = useRouter();
  const back = (e: MouseEvent) => {
    if (window.history.length < 2 || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    router.back();
  };
  return <BackLink href={href} onClick={back}>{children}</BackLink>;
}
