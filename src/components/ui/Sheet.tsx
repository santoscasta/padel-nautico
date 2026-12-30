'use client';
import { useEffect, useId, useRef, type ReactNode } from 'react';

type Props = { open: boolean; onClose: () => void; title: string; children: ReactNode };

/** `dialog` modal nativo: atrapa el foco, se cierra con Escape y lo devuelve a quien lo abrió. */
export function Sheet({ open, onClose, title, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLElement>('[data-foco]')?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // `close` llega tarde: no cuenta si la cerramos nosotros para pasar a otra hoja, ni si ya se ha vuelto a abrir.
  const dismissed = () => { if (open && !ref.current?.open) onClose(); };

  return (
    <dialog
      ref={ref} className="hoja" aria-labelledby={titleId} onClose={dismissed}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {open && (
        <div className="flex flex-col gap-4">
          <h2 id={titleId} className="text-seccion">{title}</h2>
          {children}
        </div>
      )}
    </dialog>
  );
}
