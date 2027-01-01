import type { Metadata } from 'next';
import { Plain } from '@/components/shell/Plain';
import { ToastProvider } from '@/components/ui/Toast';
import { freshDeps } from '@/lib/queries';
import { LeaveForm } from './LeaveForm';

export const metadata: Metadata = { title: 'Por qué te vas', referrer: 'no-referrer' };

/** Se llega desde el correo de baja, sin sesión. Abrirla no gasta el enlace: solo contestar. */
export default async function LeavePage({ params }: PageProps<'/baja/[id]'>) {
  const { id } = await params;
  const open = await (await freshDeps()).store.farewells.isOpen(id);
  return (
    <ToastProvider>
      <Plain>
        {open ? <LeaveForm id={id} /> : (
          <>
            <h1 className="text-pagina">Este enlace ya no vale</h1>
            <p>Se ha usado o ha caducado. Si ya has contestado, gracias.</p>
          </>
        )}
      </Plain>
    </ToastProvider>
  );
}
