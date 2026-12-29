import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Plain } from '@/components/shell/Plain';
import { ToastProvider } from '@/components/ui/Toast';
import { freshDeps } from '@/lib/queries';
import { requireViewer } from '@/lib/session';
import { Questionnaire } from './Questionnaire';

export const metadata: Metadata = { title: 'Tu nivel' };

export default async function LevelPage() {
  const { member } = await requireViewer('/nivel');
  if (!member || !['pendiente', 'aprobado'].includes(member.status)) redirect('/alta');
  const blocked = member.rated > 0 || (await (await freshDeps()).store.levelsOf(member.id, 5)).some((l) => l.outcome === 'ajuste');
  return (
    <ToastProvider>
      <Plain session>
        {blocked ? (
          <>
            <h1 className="text-pagina">Tu nivel</h1>
            <p>Tu nivel ya no depende del cuestionario. No se puede repetir.</p>
            <Link href="/app/perfil" className="boton boton-principal self-start">Ver mi perfil</Link>
          </>
        ) : <Questionnaire />}
      </Plain>
    </ToastProvider>
  );
}
