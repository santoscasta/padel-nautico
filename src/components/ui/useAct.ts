'use client';
import { useCallback, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { Result } from '@/app/actions/run';
import { useToast } from './Toast';

type Fail = Readonly<{ error: string; fields?: Readonly<Record<string, string>> }>;

/** Lanza una acción del servidor: bloquea repeticiones, enseña el error al lado y anuncia lo hecho. */
export function useAct() {
  const [pending, start] = useTransition();
  const [fail, setFail] = useState<Fail | null>(null);
  const router = useRouter();
  const toast = useToast();

  const run = useCallback((action: () => Promise<Result>, onDone?: () => void) => {
    setFail(null);
    start(async () => {
      const result = await action().catch((): Result => ({ ok: false, error: 'No se ha guardado. Inténtalo otra vez.' }));
      if (!result) return;
      if (!result.ok) {
        setFail({ error: result.error, fields: result.fields });
        return;
      }
      onDone?.();
      if (result.message) toast(result.message);
      if (result.href) router.push(result.href);
    });
  }, [router, toast]);

  return { run, pending, error: fail?.error ?? null, fields: fail?.fields ?? {}, clear: useCallback(() => setFail(null), []) };
}
