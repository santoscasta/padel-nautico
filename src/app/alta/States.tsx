/** Lo que ve quien aún no puede entrar: qué pasa, qué puede hacer y dónde se resuelve. */
import type { ReactNode } from 'react';
import Link from 'next/link';
import { DeleteAccount } from '@/components/profile/DeleteAccount';
import { Banner } from '@/components/ui/Notice';
import { formatLevel } from '@/lib/domain/level';
import type { Member } from '@/lib/store/types';
import { GENDERS } from './genders';

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="flex flex-col gap-3"><h2 className="text-seccion">{title}</h2>{children}</section>
);
/** Lo que no se puede deshacer va al final y aparte. */
const Apart = ({ children }: { children: ReactNode }) => (
  <div className="mt-4 flex flex-col items-start gap-3 border-t border-linea pt-6">{children}</div>
);

function Sent({ member }: { member: Member }) {
  const rows = [
    ['Nombre', member.firstName], ['Apellidos', member.lastName], ['Número de socio', member.memberNumber ?? 'Sin indicar'],
    ['Género', GENDERS.find((g) => g.value === member.gender)?.label], ['Correo', member.email ?? 'Sin indicar'],
  ];
  return (
    <dl className="tarjeta grid gap-3 p-5 [overflow-wrap:anywhere]">
      {rows.map(([name, value]) => <div key={name} className="min-w-0"><dt className="text-menor text-tinta-suave">{name}</dt><dd className="font-semibold">{value}</dd></div>)}
    </dl>
  );
}

/** `byMail`: la app puede enviar correos. */
export function Pending({ member, byMail }: { member: Member; byMail: boolean }) {
  return (
    <>
      <h1 className="text-pagina">Solicitud enviada</h1>
      <p>Un administrador comprobará tus datos.</p>
      {member.elo === null
        ? <><p>Mientras tanto, averigua tu nivel.</p><Link href="/nivel" className="boton boton-principal">Contestar cinco preguntas</Link></>
        : <p>Tu nivel de partida es <strong className="cifras">≈{formatLevel(member.elo)}</strong>. <Link href="/nivel" className="enlace">Repetir cuestionario</Link></p>}
      <Part title="Dónde verás la respuesta">
        <p>Aquí, en esta misma pantalla, cuando vuelvas a entrar con la misma cuenta.{byMail && member.email && <> También te la enviaremos por correo a <strong className="[overflow-wrap:anywhere]">{member.email}</strong>.</>}</p>
      </Part>
      <Part title="Lo que has enviado"><Sent member={member} /></Part>
      <Apart>
        <h2 className="text-seccion">¿Hay algún dato mal?</h2>
        <p>Una solicitud enviada no se puede cambiar. Puedes borrarla, volver a entrar y enviarla de nuevo con los datos correctos.</p>
        <DeleteAccount request />
      </Apart>
    </>
  );
}

export const Rejected = ({ reason }: { reason: string | null }) => (
  <>
    <h1 className="text-pagina">No hemos podido comprobar tu alta</h1>
    <p><strong>Motivo:</strong> {reason}</p>
    <p>Corrige los datos y envía la solicitud otra vez.</p>
    <Link href="/alta?corregir=1" className="boton boton-principal">Corregir datos</Link>
  </>
);

/** `contact`: el que esté configurado. Si no hay, se dice; no se inventa. */
export const Suspended = ({ member, contact }: { member: Member; contact: string | null }) => (
  <>
    <h1 className="text-pagina">Tu acceso está suspendido</h1>
    <p><strong>Motivo:</strong> {member.reason}</p>
    <Part title="Hasta cuándo">
      <p>No hay fecha fijada. Cuando un administrador la levante, podrás entrar con esta misma cuenta.</p>
    </Part>
    <Part title="Si quieres que se revise">
      {contact
        ? <p>Contacto: <strong className="[overflow-wrap:anywhere]">{contact}</strong></p>
        : <Banner tone="aviso">Texto provisional. El club todavía tiene que indicar aquí a quién pedir la revisión.</Banner>}
    </Part>
    <Apart>
      <p className="text-menor text-tinta-suave">También puedes borrar tu cuenta. No se puede deshacer.</p>
      <DeleteAccount />
    </Apart>
  </>
);
