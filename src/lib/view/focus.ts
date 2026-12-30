type Control = HTMLElement & { disabled?: boolean };

/**
 * Un botón que se apaga mientras guarda suelta el foco. Al acabar vuelve a él o, si ya no está, al contenido de la página.
 * Devuelve null si el foco ya está en otro sitio.
 */
export function focusAfter(trigger: Control | null, page: Document): HTMLElement | null {
  const now = page.activeElement;
  if (now && now !== page.body) return null;
  if (trigger?.isConnected && !trigger.disabled) return trigger;
  return page.getElementById('contenido');
}
