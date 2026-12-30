import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { requireActive } from '@/lib/session';
import { faceOf } from '@/lib/view/match-view';
import { GenderForm, PhotoForm } from './EditForms';

export const metadata: Metadata = { title: 'Editar perfil' };

export default async function EditProfilePage() {
  const { member: me } = await requireActive();
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <Link href="/app/perfil" className="enlace inline-flex min-h-12 items-center gap-1 self-start"><ChevronLeft aria-hidden="true" size={20} />Perfil</Link>
      <h1 className="text-pagina">Editar perfil</h1>
      <PhotoForm face={faceOf(me)} />
      <GenderForm gender={me.gender} />
      <section className="tarjeta flex flex-col gap-3 p-5" aria-labelledby="datos">
        <h2 id="datos" className="text-seccion">Tus datos de socio</h2>
        <dl className="grid gap-3 [overflow-wrap:anywhere]">
          {[['Nombre', me.firstName], ['Apellidos', me.lastName], ['Número de socio', me.memberNumber ?? 'Sin indicar'], ['Correo', me.email]].map(([k, v]) => (
            <div key={k} className="min-w-0"><dt className="text-menor text-tinta-suave">{k}</dt><dd className="font-semibold">{v}</dd></div>
          ))}
        </dl>
        <p>Para corregirlos o completarlos, habla con un administrador.</p>
      </section>
    </div>
  );
}
