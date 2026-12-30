'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Sheet } from '@/components/ui/Sheet';
import { willReplace } from '@/components/ui/Trail';
import { isStaff, ROLE_NAMES } from '@/lib/domain/roles';
import { absencesText, listHref, memberHref, STATUS_NAMES, type ListPlace, type MemberView } from '@/lib/view/admin-members';
import { MemberFile } from './MemberFile';

export type ListProps = {
  members: ReadonlyArray<MemberView>;
  /** De quién está abierta la ficha (`socio` en la dirección). Puede no estar en la lista. */
  picked: MemberView | null;
  canName: boolean;
  meId: string;
};

function MemberRow({ member: m, href, onOpen }: { member: MemberView; href: string; onOpen: () => void }) {
  return (
    <li className="flex items-center justify-between gap-3 border-t border-linea px-4 py-3 first:border-t-0">
      <div className="min-w-0">
        <h3 className="font-sans text-base font-semibold [overflow-wrap:anywhere]">{m.name}</h3>
        <p className="cifras text-menor text-tinta-suave">{m.memberNumber || 'Sin número'} · {m.level ? `Nivel ${m.level}` : 'Sin nivel'}{m.status === 'aprobado' && ` · ${STATUS_NAMES.aprobado}`}</p>
        <p className="flex flex-wrap gap-2">
          {m.status !== 'aprobado' && <span className="mt-1 bg-cielo-suave px-2 text-etiqueta font-semibold">{STATUS_NAMES[m.status]}</span>}
          {isStaff(m.role) && <span className="mt-1 bg-oro px-2 text-etiqueta font-semibold">{ROLE_NAMES[m.role]}</span>}
          {m.absences.length > 0 && <span className="mt-1 bg-oro-suave px-2 text-etiqueta font-semibold">{absencesText(m.absences.length)}</span>}
        </p>
      </div>
      <Link href={href} scroll={false} prefetch={false} onClick={onOpen} className="boton boton-secundario boton-breve flex-none max-sm:px-3">
        Gestionar<span className="sr-only"> a {m.name}</span>
      </Link>
    </li>
  );
}

/** La lista no se mueve al abrir una ficha: está encima. La ficha va en la dirección, así que «atrás» la cierra. */
export function MemberList({ members, picked, canName, meId, place }: ListProps & { place: ListPlace }) {
  const router = useRouter();
  const cameFromList = useRef(false);
  // Se cierra al momento, sin esperar a que cambie la dirección.
  const [closed, setClosed] = useState<string | null>(null);
  if (!picked && closed) setClosed(null);
  const open = (id: string) => () => {
    cameFromList.current = true;
    setClosed((was) => (was === id ? null : was));
  };
  const close = () => {
    setClosed(picked?.id ?? null);
    if (cameFromList.current) router.back();
    else {
      willReplace();
      router.replace(listHref(place), { scroll: false });
    }
  };
  return (
    <>
      {members.length > 0 && (
        <ul className="tarjeta">
          {members.map((m) => <MemberRow key={m.id} member={m} href={memberHref(place, m.id)} onOpen={open(m.id)} />)}
        </ul>
      )}
      <Sheet open={picked !== null && picked.id !== closed} onClose={close} title={picked?.name ?? ''}>
        {picked && <MemberFile key={picked.id} member={picked} canName={canName} isMe={picked.id === meId} />}
        <div className="flex flex-col border-t border-linea pt-4"><button type="button" className="boton boton-secundario" onClick={close}>Volver a la lista</button></div>
      </Sheet>
    </>
  );
}
