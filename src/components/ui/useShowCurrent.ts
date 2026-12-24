import { useEffect, type RefObject } from 'react';

const PEEK = 64;

/** Desplaza una tira horizontal hasta el elemento elegido, dejando asomar el anterior. */
export function useShowCurrent(ref: RefObject<HTMLElement | null>, selected: string): void {
  useEffect(() => {
    const strip = ref.current;
    const current = strip?.querySelector<HTMLElement>('[aria-current]');
    if (strip && current) strip.scrollLeft = current.offsetLeft - PEEK;
  }, [ref, selected]);
}
