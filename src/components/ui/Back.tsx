'use client';
import type { MouseEvent } from 'react';
import { useRouter } from 'next/navigation';
import { cameFrom } from '@/lib/view/origin';
import { BackLink } from './BackLink';
import { currentTrail } from './Trail';

/**
 * Vuelve a la pantalla anterior conservando filtros y posición. Con nombre, solo si la anterior es esa: lo que se lee
 * es adonde se va. La app instalada no tiene botón «atrás».
 */
export function Back({ href, children }: { href: string; children?: string }) {
  const router = useRouter();
  const back = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    const trail = currentTrail();
    if (children === undefined ? trail.length < 2 : !cameFrom(trail, href)) return;
    e.preventDefault();
    router.back();
  };
  return <BackLink href={href} onClick={back}>{children ?? 'Volver'}</BackLink>;
}
