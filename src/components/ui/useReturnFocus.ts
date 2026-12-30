'use client';
import { useCallback, useEffect, useRef } from 'react';
import { focusAfter } from '@/lib/view/focus';

/** `remember` guarda quién lanza la acción; cuando `pending` termina, el foco vuelve allí. `forget`, si se cambia de página. */
export function useReturnFocus(pending: boolean) {
  const trigger = useRef<HTMLElement | null>(null);
  const waiting = useRef(false);

  const giveBack = useCallback(() => {
    if (!waiting.current) return;
    waiting.current = false;
    focusAfter(trigger.current, document)?.focus({ preventScroll: true });
  }, []);

  useEffect(() => { if (!pending) giveBack(); }, [pending, giveBack]);
  // Si la acción quita de la página a quien la lanzó, `pending` ya no llega a cambiar.
  useEffect(() => giveBack, [giveBack]);

  const remember = useCallback(() => {
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    waiting.current = true;
  }, []);
  const forget = useCallback(() => { waiting.current = false; }, []);
  return { remember, forget };
}
