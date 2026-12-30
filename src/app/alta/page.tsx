import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Plain } from '@/components/shell/Plain';
import { DeleteAccount } from '@/components/profile/DeleteAccount';
import { Banner } from '@/components/ui/Notice';
import { ToastProvider } from '@/components/ui/Toast';
import { canSendMail } from '@/lib/env';
import { formatLevel } from '@/lib/domain/level';
import { requireViewer } from '@/lib/session';
import type { Member } from '@/lib/store/types';
import { AltaForm, type AltaValues } from './AltaForm';

export const metadata: Metadata = { title: 'Alta' };

function splitName(full: string | null): Pick<AltaValues, 'firstName' | 'lastName'> {
  const [firstName = '', ...rest] = (full ?? '').trim().split(/\s+/);
  return { firstName, lastName: rest.join(' ') };
}

function Pending({ member }: { member: Member }) {
  const news = canSendMail() ? 'Te avisaremos por correo.' : 'Vuelve a entrar más tarde para ver la respuesta.';
  return (
    <>
      <h1 className="text-pagina">Solicitud enviada</h1>
      {member.elo === null ? (
        <>
          <p>Un administrador comprobará tus datos. Mientras tanto, averigua tu nivel.</p>
          <Link href="/nivel" className="boton boton-principal">Contestar cinco preguntas</Link>
        </>
      ) : (
        <>
          <p>Un administrador comprobará tus datos. {news}</p>
          <p>Tu nivel de partida es <strong className="cifras">≈{formatLevel(member.elo)}</strong>. <Link href="/nivel" className="enlace">Repetir cuestionario</Link></p>
        </>
      )}
    </>
  );
}

export default async function AltaPage({ searchParams }: PageProps<'/alta'>) {
  const { member, identity } = await requireViewer('/alta');
  const { enlace, corregir } = await searchParams;
  if (member?.status === 'aprobado') redirect(member.elo === null ? '/nivel' : '/app');
  const isNew = !member || (member.status === 'rechazado' && corregir === '1');

  return (
    <ToastProvider>
      <Plain session>
        {isNew && (
          <>
            <h1 className="text-pagina">Date de alta</h1>
            <p>Comprobamos que eres socio antes de enseñarte partidos.</p>
            <AltaForm initial={member
              ? { firstName: member.firstName ?? '', lastName: member.lastName ?? '', memberNumber: member.memberNumber ?? '', gender: member.gender }
              : { ...splitName(identity.name), memberNumber: '', gender: null }} />
          </>
        )}
        {member?.status === 'pendiente' && <Pending member={member} />}
        {member?.status === 'rechazado' && !isNew && (
          <>
            <h1 className="text-pagina">No hemos podido comprobar tu alta</h1>
            <p>Motivo: {member.reason} Corrige los datos y vuelve a enviarla.</p>
            <Link href="/alta?corregir=1" className="boton boton-principal">Corregir datos</Link>
          </>
        )}
        {member?.status === 'suspendido' && (
          <>
            <h1 className="text-pagina">Tu acceso está suspendido</h1>
            <p>Motivo: {member.reason}</p>
            <DeleteAccount />
          </>
        )}
        {enlace && member?.status !== 'suspendido' && <Banner>Cuando te aprueben, vuelve a abrir el enlace del partido.</Banner>}
      </Plain>
    </ToastProvider>
  );
}
