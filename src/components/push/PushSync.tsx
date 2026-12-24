'use client';
import { useEffect } from 'react';
import { keepDevice } from '@/app/actions/devices';
import { currentDevice } from '@/lib/push-client';

const DONE = 'pala-dispositivo';

/** Tras volver a entrar, este dispositivo sigue recibiendo avisos sin tener que activarlos otra vez. */
export function PushSync({ memberId }: { memberId: string }) {
  useEffect(() => {
    if (sessionStorage.getItem(DONE) === memberId) return;
    void (async () => {
      try {
        const device = await currentDevice(memberId);
        if (device && !(await keepDevice(device)).ok) return;
        sessionStorage.setItem(DONE, memberId);
      } catch {
        // Se vuelve a intentar al abrir otra página.
      }
    })();
  }, [memberId]);
  return null;
}
