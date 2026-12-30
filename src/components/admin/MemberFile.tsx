'use client';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Check } from 'lucide-react';
import { readmit } from '@/app/actions/members';
import type { Result } from '@/app/actions/run';
import { ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';
import { isStaff, ROLE_NAMES } from '@/lib/domain/roles';
import { STATUS_NAMES, type MemberView } from '@/lib/view/admin-members';
import { Absences } from './Absences';
import { CorrectSheet, LevelSheet, RoleSheet, SuspendSheet } from './MemberSheets';

const Fact = ({ name, children }: { name: string; children: string }) => (
  <div className="flex flex-wrap justify-between gap-x-4 border-t border-linea py-2 first:border-t-0">
    <dt className="text-menor text-tinta-suave">{name}</dt>
    <dd className="min-w-0 font-semibold [overflow-wrap:anywhere]">{children}</dd>
  </div>
);

const Facts = ({ member: m }: { member: MemberView }) => (
  <dl>
    <Fact name="Estado">{STATUS_NAMES[m.status]}</Fact>
    {isStaff(m.role) && <Fact name="Cargo">{ROLE_NAMES[m.role]}</Fact>}
    <Fact name="Número de socio">{m.memberNumber || 'Sin número'}</Fact>
    <Fact name="Nivel">{m.level ?? 'Sin nivel'}</Fact>
    <Fact name="Correo">{m.email || 'Sin correo'}</Fact>
  </dl>
);

type SheetName = 'corregir' | 'nivel' | 'cargo' | 'suspender';
type Props = { member: MemberView; canName: boolean; isMe: boolean };

/** Todo lo que se puede hacer con una persona. El servidor vuelve a comprobar cada permiso. */
export function MemberFile({ member: m, canName, isMe }: Props) {
  const [opened, setOpened] = useState<Readonly<{ name: SheetName; from: HTMLElement }> | null>(null);
  const [done, setDone] = useState('');
  const { run, pending, error } = useAct();
  const news = useRef<HTMLDivElement>(null);
  // Al cerrar una hoja, el foco vuelve a su botón o, si la acción lo ha quitado, a lo que ha pasado.
  useEffect(() => {
    const told = news.current;
    return () => { if (opened) (opened.from.isConnected ? opened.from : told)?.focus(); };
  }, [opened]);
  const open = (name: SheetName) => (e: MouseEvent<HTMLElement>) => setOpened({ name, from: e.currentTarget });
  const tell = async (work: Promise<Result>): Promise<Result> => {
    setDone('');
    const result = await work;
    if (!result.ok) return result;
    setDone(result.message ?? 'Guardado.');
    return { ok: true };
  };
  const active = m.status === 'aprobado';
  const sheet = opened?.name;
  const props = { member: m, onClose: () => setOpened(null), tell };
  return (
    <>
      <div ref={news} role="status" tabIndex={-1} className="outline-none">
        {done && <p className="flex items-start gap-2 rounded-campo bg-brote px-4 py-3 font-semibold"><Check aria-hidden="true" size={20} className="mt-0.5 flex-none" />{done}</p>}
      </div>
      <div tabIndex={-1} data-foco><Facts member={m} /></div>
      <Absences memberId={m.id} name={m.name} list={m.absences} tell={tell} />
      <ErrorText>{error}</ErrorText>
      <div className="flex flex-col gap-3">
        <button className="boton boton-secundario" onClick={open('corregir')}>Corregir datos</button>
        {active && m.level && !isMe && <button className="boton boton-secundario" onClick={open('nivel')}>Ajustar nivel</button>}
        {canName && active && m.role !== 'super' && <button className="boton boton-secundario" onClick={open('cargo')}>{isStaff(m.role) ? 'Cambiar cargo' : 'Dar un cargo'}</button>}
        {active && !isStaff(m.role) && <button className="boton boton-baja" onClick={open('suspender')}>Suspender</button>}
        {m.status === 'suspendido' && <button className="boton boton-secundario" disabled={pending} onClick={() => run(() => tell(readmit(m.id)))}>Volver a admitir</button>}
      </div>
      {sheet === 'corregir' && <CorrectSheet {...props} />}
      {sheet === 'nivel' && <LevelSheet {...props} />}
      {sheet === 'cargo' && m.role !== 'super' && <RoleSheet {...props} current={m.role} />}
      {sheet === 'suspender' && <SuspendSheet {...props} />}
    </>
  );
}
