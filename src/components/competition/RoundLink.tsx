'use client';
import type { MouseEvent, ReactNode } from 'react';
import { focusRound, ROUNDS_ID } from './round-focus';

type Props = { href: string; round: number; children: ReactNode };

/**
 * Lleva al selector con esa ronda abierta. Los cruces ya están en la página: se cambia la dirección sin volver a pedirla,
 * así no parpadea y «Atrás» regresa a donde se estaba. `RoundsInUrl` lee la ronda y le pone el foco.
 */
export function RoundLink({ href, round, children }: Props) {
  const go = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const isOpen = new URLSearchParams(window.location.search).get('ronda') === String(round);
    if (window.location.pathname + window.location.search + window.location.hash !== href) window.history.pushState(null, '', href);
    document.getElementById(ROUNDS_ID)?.scrollIntoView();
    if (isOpen) focusRound(round);
  };
  return <a href={href} onClick={go} className="enlace inline-flex min-h-12 items-center">{children}</a>;
}
