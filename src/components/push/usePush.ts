'use client';
import { useCallback, useEffect, useState } from 'react';
import { removeDevice, saveDevice, testDevice } from '@/app/actions/devices';
import type { Result } from '@/app/actions/run';
import { useToast } from '@/components/ui/Toast';
import { useReturnFocus } from '@/components/ui/useReturnFocus';
import { currentDevice, disablePush, enablePush, pushState, rememberOwner, type PushState } from '@/lib/push-client';

const TEXT_FAILED = 'No hemos podido activar los avisos. Inténtalo otra vez.';
/** El navegador puede quedarse esperando si el servicio de avisos no responde. */
const LIMIT_MS = 20_000;
const inTime = <T,>(work: Promise<T>): Promise<T> =>
  Promise.race([work, new Promise<never>((_, no) => { setTimeout(() => no(new Error('sin respuesta')), LIMIT_MS); })]);

/** Estado y órdenes de los avisos en este dispositivo. `state` es null hasta saberlo. */
export function usePush(memberId: string, publicKey: string) {
  const [state, setState] = useState<PushState | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
  const { remember } = useReturnFocus(pending);

  useEffect(() => {
    void pushState(memberId).then(setState, () => setState('no-disponible'));
  }, [memberId]);

  const attempt = useCallback(async (work: () => Promise<Result | null>) => {
    remember();
    setPending(true);
    setError(null);
    try {
      const result = await work();
      if (result && !result.ok) setError(result.error);
      if (result?.ok && result.message) toast(result.message);
      setState(await pushState(memberId));
    } catch {
      setError(TEXT_FAILED);
    } finally {
      setPending(false);
    }
  }, [memberId, toast, remember]);

  const enable = () => attempt(async () => {
    const device = await inTime(enablePush(publicKey));
    if (!device) return null;
    const result = await saveDevice(device);
    if (result.ok) rememberOwner(memberId);
    return result;
  });
  const disable = () => attempt(async () => {
    const endpoint = await disablePush();
    return endpoint ? removeDevice(endpoint) : null;
  });
  const test = () => attempt(async () => {
    const device = await currentDevice(memberId);
    return device ? testDevice(device) : null;
  });
  return { state, pending, error, enable, disable, test };
}
