'use client';
import { useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { follow } from '@/lib/view/origin';

let trail: ReadonlyArray<string> = [];
let popped = false;
let replaced = false;
export const currentTrail = (): ReadonlyArray<string> => trail;

/** Hay que llamarla justo antes de cambiar la dirección sin añadir una pantalla al historial. */
export const willReplace = (): void => { replaced = true; };

/** Apunta las pantallas por las que se pasa, para que «volver» sepa si puede usar el historial. */
export function Trail() {
  const path = usePathname();
  const query = useSearchParams().toString();
  useEffect(() => {
    const onPop = () => { popped = true; };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  useEffect(() => {
    trail = follow(replaced ? trail.slice(0, -1) : trail, query ? `${path}?${query}` : path, popped);
    popped = false;
    replaced = false;
  }, [path, query]);
  return null;
}
