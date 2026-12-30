'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from './Toast';

const SLACK_MS = 1000;
const LONGEST_MS = 2 ** 31 - 1;

/**
 * Actualiza la pantalla cuando vence un plazo que está enseñando y al volver a la pestaña. `inMs` son los milisegundos que
 * faltaban según el servidor: el reloj del móvil puede ir mal.
 */
export function Expiry({ inMs, text }: { inMs: number | null; text: string }) {
  const router = useRouter();
  const toast = useToast();

  useEffect(() => {
    // Si al llegar ya había vencido, refrescar no lo ha quitado: insistir sería un bucle.
    if (inMs === null || inMs <= 0) return;
    const timer = setTimeout(() => { toast(text); router.refresh(); }, Math.min(inMs + SLACK_MS, LONGEST_MS));
    return () => clearTimeout(timer);
  }, [inMs, text, router, toast]);

  useEffect(() => {
    const onShow = () => { if (document.visibilityState === 'visible') router.refresh(); };
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, [router]);

  return null;
}
