'use client';
import { useEffect, useRef, useState, type RefObject } from 'react';
import type { SheetName } from './MatchSheets';

const isLost = (): boolean => document.activeElement === null || document.activeElement === document.body;

/**
 * Cuando lo que se puede hacer cambia solo (vence un turno, alguien ocupa la plaza), devuelve el texto que hay que anunciar.
 * Y si al cambiar, o al cerrar una hoja que nadie abrió con un botón, el foco se queda sin sitio, lo lleva a `heading`.
 */
export function useStepNews(step: Readonly<{ do: string; text?: string }>, sheet: SheetName | null, heading: RefObject<HTMLElement | null>): string {
  const [seen, setSeen] = useState(step.do);
  const [news, setNews] = useState('');
  const before = useRef({ step: step.do, sheet });
  if (seen !== step.do) {
    setSeen(step.do);
    setNews(step.text ?? '');
  }

  useEffect(() => {
    const was = before.current;
    before.current = { step: step.do, sheet };
    const closed = was.sheet !== null && sheet === null;
    if (!closed && was.step === step.do) return;
    // El diálogo devuelve el foco al cerrarse; se mira después.
    const timer = setTimeout(() => { if (isLost()) heading.current?.focus({ preventScroll: true }); });
    return () => clearTimeout(timer);
  }, [step.do, sheet, heading]);

  return news;
}
