import { useEffect, type RefObject } from 'react';

/** Centra el elemento elegido en su tira horizontal, si la tira no cabe entera. */
export function useShowCurrent(ref: RefObject<HTMLElement | null>, selected: string): void {
  useEffect(() => {
    const current = ref.current?.querySelector<HTMLElement>('[aria-current], label:has(input:checked)');
    const strip = current?.parentElement;
    if (strip && current) strip.scrollLeft = current.offsetLeft - (strip.clientWidth - current.offsetWidth) / 2;
  }, [ref, selected]);
}
