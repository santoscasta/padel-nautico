export const ROUNDS_ID = 'cruces';

/** El título de la ronda que esté a la vista: el del selector o, en escritorio, el del cuadro. */
export function focusRound(round: number): void {
  const title = [...document.querySelectorAll<HTMLElement>(`[data-ronda="${round}"]`)].find((t) => t.offsetParent !== null);
  if (!title) return;
  title.focus({ preventScroll: true });
  // Con la letra ampliada, el cuadro no cabe entero y la ronda puede quedar fuera por un lado.
  const strip = title.closest('.cuadro');
  if (strip) strip.scrollLeft += title.getBoundingClientRect().left - strip.getBoundingClientRect().left;
}
