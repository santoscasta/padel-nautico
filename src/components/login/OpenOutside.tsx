import { CopyLink } from '@/components/match/Share';
import { Banner } from '@/components/ui/Notice';
import { ToastProvider } from '@/components/ui/Toast';

/** Para quien abre Pádel Náutico desde dentro de otra app, donde la entrada con Google puede fallar. */
export function OpenOutside({ url }: { url: string }) {
  return (
    <ToastProvider>
      <Banner tone="aviso">
        <p className="font-semibold">Abre Pádel Náutico en Safari o Chrome</p>
        <p>Estás dentro de otra app, como Instagram, y ahí Google puede no dejarte entrar.</p>
        <p className="mb-3 mt-2">Busca «Abrir en el navegador» en el menú de esta pantalla, o copia el enlace y pégalo en Safari o Chrome.</p>
        <CopyLink url={url} />
      </Banner>
    </ToastProvider>
  );
}
