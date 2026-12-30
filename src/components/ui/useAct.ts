'use client';
import { useCallback, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { Result } from '@/app/actions/run';
import { useToast } from './Toast';
import { useReturnFocus } from './useReturnFocus';

type Fail = Readonly<{ error: string; fields?: Readonly<Record<string, string>> }>;

/** Lanza una acción del servidor: bloquea repeticiones, enseña el error al lado, anuncia lo hecho y no pierde el foco. */
export function useAct() {
  const [pending, start] = useTransition();
  const [fail, setFail] = useState<Fail | null>(null);
  const router = useRouter();
  const toast = useToast();
  const { remember, forget } = useReturnFocus(pending);

  const run = useCallback((action: () => Promise<Result>, onDone?: () => void) => {
    setFail(null);
    remember();
    start(async () => {
      const result = await action().catch((): Result => ({ ok: false, error: 'No se ha guardado. Inténtalo otra vez.' }));
      if (!result) return;
      if (!result.ok) {
        setFail({ error: result.error, fields: result.fields });
        return;
      }
      onDone?.();
      if (result.message) toast(result.message);
      if (result.href) {
        forget();
        router.push(result.href);
      }
    });
  }, [router, toast, remember, forget]);

  return { run, pending, error: fail?.error ?? null, fields: fail?.fields ?? {}, clear: useCallback(() => setFail(null), []) };
}
