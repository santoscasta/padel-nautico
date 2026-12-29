'use client';
import { useState } from 'react';
import Form from 'next/form';
import Link from 'next/link';
import { correctMember, readmit, setRole, suspend } from '@/app/actions/members';
import { Choice, type Option } from '@/components/ui/Choice';
import { Confirm } from '@/components/ui/Confirm';
import { Empty, ErrorText } from '@/components/ui/Notice';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { useAct } from '@/components/ui/useAct';
import { isStaff, ROLE_NAMES, type MemberRole, type Role } from '@/lib/domain/roles';
import type { MemberStatus } from '@/lib/store/types';

export type MemberView = Readonly<{ id: string; status: MemberStatus; role: Role; firstName: string; lastName: string; memberNumber: string; email: string }>;
const STATUS: Record<MemberStatus, string> = {
  pendiente: 'Pendiente', aprobado: 'Aprobado', rechazado: 'Rechazado', suspendido: 'Suspendido', borrado: 'Dado de baja',
};

const ROLE_OPTIONS: ReadonlyArray<Option<MemberRole>> = [
  { value: 'socio', label: 'Sin cargo', hint: 'Juega como cualquier socio.' },
  { value: 'gestor', label: ROLE_NAMES.gestor, hint: 'Aprueba altas y decide resultados sin acuerdo.' },
  { value: 'admin', label: ROLE_NAMES.admin, hint: 'Además corrige y suspende socios, cambia las horas y cancela partidos.' },
];

function RoleSheet({ member: m, current, onClose }: { member: MemberView; current: MemberRole; onClose: () => void }) {
  const [role, choose] = useState<MemberRole>(current);
  return (
    <Confirm
      open onClose={onClose} title={`Cargo de ${m.firstName} ${m.lastName}`} yes="Guardar cargo" no="Volver"
      disabled={role === current} action={() => setRole(m.id, role)}
    >
      <Choice name="cargo" legend="Cargo" hideLegend options={ROLE_OPTIONS} value={role} onChange={choose} />
      <p className="text-menor text-tinta-suave">Vale desde este momento y le llegará un aviso.</p>
    </Confirm>
  );
}

function CorrectSheet({ member: m, onClose }: { member: MemberView; onClose: () => void }) {
  const [values, setValues] = useState({ firstName: m.firstName, lastName: m.lastName, memberNumber: m.memberNumber });
  const { run, pending, error, fields } = useAct();
  const field = (name: keyof typeof values) => ({
    name, value: values[name], error: fields[name],
    onChange: (e: { target: { value: string } }) => setValues((v) => ({ ...v, [name]: e.target.value })),
  });
  return (
    <Sheet open onClose={onClose} title="Corregir datos">
      <form noValidate className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); run(() => correctMember(m.id, values), onClose); }}>
        <TextField {...field('firstName')} label="Nombre" maxLength={40} />
        <TextField {...field('lastName')} label="Apellidos" maxLength={60} />
        <TextField {...field('memberNumber')} label="Número de socio" maxLength={14} />
        <ErrorText>{error}</ErrorText>
        <button className="boton boton-principal" disabled={pending}>{pending ? 'Guardando…' : 'Guardar datos'}</button>
        <button type="button" className="boton boton-secundario" onClick={onClose}>Volver</button>
      </form>
    </Sheet>
  );
}

function MemberRow({ member: m, canName }: { member: MemberView; canName: boolean }) {
  const [sheet, setSheet] = useState<'corregir' | 'cargo' | 'suspender' | null>(null);
  const { run, pending, error } = useAct();
  const name = `${m.firstName} ${m.lastName}`;
  return (
    <li className="tarjeta flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="break-words font-sans text-base font-semibold">{name}</h3>
          <p className="break-all text-menor text-tinta-suave">Socio {m.memberNumber} · {m.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isStaff(m.role) && <span className="bg-oro px-2 text-etiqueta font-semibold">{ROLE_NAMES[m.role]}</span>}
          <span className={`px-2 text-etiqueta font-semibold ${m.status === 'aprobado' ? 'bg-brote' : 'bg-cielo-suave'}`}>{STATUS[m.status]}</span>
        </div>
      </div>
      <ErrorText>{error}</ErrorText>
      <div className="flex flex-wrap gap-3">
        <button className="boton boton-secundario" onClick={() => setSheet('corregir')}>Corregir datos<span className="sr-only"> de {name}</span></button>
        {canName && m.status === 'aprobado' && m.role !== 'super' && <button className="boton boton-secundario" onClick={() => setSheet('cargo')}>{isStaff(m.role) ? 'Cambiar cargo' : 'Dar un cargo'}<span className="sr-only"> a {name}</span></button>}
        {m.status === 'aprobado' && !isStaff(m.role) && <button className="boton boton-baja" onClick={() => setSheet('suspender')}>Suspender<span className="sr-only"> a {name}</span></button>}
        {m.status === 'suspendido' && <button className="boton boton-secundario" disabled={pending} onClick={() => run(() => readmit(m.id))}>Volver a admitir<span className="sr-only"> a {name}</span></button>}
      </div>
      {sheet === 'corregir' && <CorrectSheet member={m} onClose={() => setSheet(null)} />}
      {sheet === 'cargo' && m.role !== 'super' && <RoleSheet member={m} current={m.role} onClose={() => setSheet(null)} />}
      <Confirm
        open={sheet === 'suspender'} onClose={() => setSheet(null)} title={`¿Suspendes a ${name}?`} yes="Suspender" no="Volver" danger
        reasonHint="Lo leerá la persona." action={(reason) => suspend(m.id, reason)}
      >
        <p>Dejará de ver los partidos y se le dará de baja de los que tenga por jugar.</p>
      </Confirm>
    </li>
  );
}

type ListProps = { members: ReadonlyArray<MemberView>; canName: boolean };

function MemberList({ members, canName }: ListProps) {
  return <ul className="flex flex-col gap-3">{members.map((m) => <MemberRow key={m.id} member={m} canName={canName} />)}</ul>;
}

/** Quién ayuda a llevar la app. Solo lo ve el superadministrador. */
export function Team({ members }: { members: ReadonlyArray<MemberView> }) {
  return (
    <>
      <p>Personas que ayudan a llevar Pala. Solo un superadministrador puede dar y quitar cargos.</p>
      <MemberList members={members} canName />
      <Link href="/app/admin?seccion=socios" className="boton boton-principal self-start">Buscar a otra persona</Link>
    </>
  );
}

export function MemberSearch({ text, members, canName }: ListProps & { text: string }) {
  return (
    <>
      <Form action="/app/admin" className="flex flex-wrap items-end gap-3" role="search">
        <input type="hidden" name="seccion" value="socios" />
        <div className="min-w-0 flex-[1_1_12rem]">
          <label htmlFor="q" className="mb-1 block font-semibold">Nombre o número de socio</label>
          <input id="q" name="q" type="search" defaultValue={text} maxLength={60} className="campo" />
        </div>
        <button className="boton boton-principal">Buscar</button>
      </Form>
      {members.length === 0
        ? <Empty>No encontramos a nadie con esos datos.</Empty>
        : <MemberList members={members} canName={canName} />}
      {members.length === 50 && <p>Hay más. Busca por nombre o número para encontrarlos.</p>}
    </>
  );
}
