/**
 * Lleva al primer control que haya de esa lista: abre su grupo si está plegado, le da el foco y deja su título
 * a la vista bajo la cabecera fija (`scroll-padding`). Falso si no hay ninguno.
 */
export function jumpTo(names: ReadonlyArray<string>, root: ParentNode = document): boolean {
  const find = (name: string) => root.querySelector<HTMLElement>(`input[name="${name}"]:checked`)
    ?? root.querySelector<HTMLElement>(`input[name="${name}"]:not(:disabled)`);
  const control = names.reduce<HTMLElement | null>((found, name) => found ?? find(name), null);
  if (!control) return false;
  const fold = control.closest('details');
  if (fold) fold.open = true;
  control.focus({ preventScroll: true });
  (control.closest('fieldset') ?? control).scrollIntoView({ block: 'start' });
  return true;
}
