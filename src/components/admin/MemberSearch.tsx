'use client';
import { useState } from 'react';
import Link from 'next/link';
import Form from 'next/form';
import { adjustLevel, correctMember, readmit, setRole, suspend } from '@/app/actions/members';
import { Absences } from './Absences';
import { Choice, type Option } from '@/components/ui/Choice';
import type { AbsenceView } from '@/lib/view/absences';
import { Confirm } from '@/components/ui/Confirm';
import { Empty, ErrorText } from '@/components/ui/Notice';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { useAct } from '@/components/ui/useAct';
import { isStaff, ROLE_NAMES, type MemberRole, type Role } from '@/lib/domain/roles';
import type { MemberStatus } from '@/lib/store/types';

export type MemberView = Readonly<{
  id: string; status: MemberStatus; role: Role; firstName: string; lastName: string; memberNumber: string; email: string;
  level: string | null; absences: ReadonlyArray<AbsenceView>;
}>;
const STATUS: Record<MemberStatus, string> = {
  pendiente: 'Pendiente', aprobado: 'Aprobado', rechazado: 'Rechazado', suspendido: 'Suspendido', borrado: 'Dado de baja',
};

const ROLE_OPTIONS: ReadonlyArray<Option<MemberRole>> = [
  { value: 'socio', label: 'Sin cargo', hint: 'Juega como cualquier socio.' },
  { value: 'gestor', label: ROLE_NAMES.gestor, hint: 'Aprueba altas y decide resultados sin acuerdo.' },
  { value: 'admin', label: ROLE_NAMES.admin, hint: 'Además lleva socios y niveles, horas, partidos, torneos y liga.' },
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
        <TextField {...field('memberNumber')} label="Número de socio (opcional)" maxLength={14} />
        <ErrorText>{error}</ErrorText>
        <button className="boton boton-principal" disabled={pending}>{pending ? 'Guardando…' : 'Guardar datos'}</button>
        <button type="button" className="boton boton-secundario" onClick={onClose}>Volver</button>
      </form>
    </Sheet>
  );
}

function LevelSheet({ member: m, name, onClose }: { member: MemberView; name: string; onClose: () => void }) {
  const [level, setLevel] = useState(m.level ?? '');
  return (
    <Confirm
      open onClose={onClose} title="Ajustar nivel" yes="Guardar nivel" no="Volver" disabled={level.trim() === '' || level === m.level}
      reasonHint="Lo leerá la persona." action={(reason) => adjustLevel(m.id, level, reason)}
    >
      <p>{name} tiene ahora un {m.level}. Sus próximos partidos partirán del nivel nuevo; los ya jugados no cambian.</p>
      <TextField name="level" label="Nivel nuevo" hint="De 1,0 a 7,0." inputMode="decimal" autoComplete="off" maxLength={3} value={level} onChange={(e) => setLevel(e.target.value)} />
    </Confirm>
  );
}

function MemberRow({ member: m, canName, isMe }: { member: MemberView; canName: boolean; isMe: boolean }) {
  const [sheet, setSheet] = useState<'corregir' | 'nivel' | 'cargo' | 'suspender' | null>(null);
  const { run, pending, error } = useAct();
  const name = `${m.firstName} ${m.lastName}`;
  return (
    <li className="tarjeta flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="break-words font-sans text-base font-semibold">{name}</h3>
          <p className="break-all text-menor text-tinta-suave">{m.memberNumber ? `Socio ${m.memberNumber}` : 'Sin número de socio'} · {m.email}</p>
          {m.level && <p className="cifras text-menor">Nivel {m.level}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {isStaff(m.role) && <span className="bg-oro px-2 text-etiqueta font-semibold">{ROLE_NAMES[m.role]}</span>}
          <span className={`px-2 text-etiqueta font-semibold ${m.status === 'aprobado' ? 'bg-brote' : 'bg-cielo-suave'}`}>{STATUS[m.status]}</span>
        </div>
      </div>
      <Absences memberId={m.id} name={name} list={m.absences} />
      <ErrorText>{error}</ErrorText>
      <div className="flex flex-wrap gap-3">
        <button className="boton boton-secundario" onClick={() => setSheet('corregir')}>Corregir datos<span className="sr-only"> de {name}</span></button>
        {m.status === 'aprobado' && m.level && !isMe && <button className="boton boton-secundario" onClick={() => setSheet('nivel')}>Ajustar nivel<span className="sr-only"> de {name}</span></button>}
        {canName && m.status === 'aprobado' && m.role !== 'super' && <button className="boton boton-secundario" onClick={() => setSheet('cargo')}>{isStaff(m.role) ? 'Cambiar cargo' : 'Dar un cargo'}<span className="sr-only"> a {name}</span></button>}
        {m.status === 'aprobado' && !isStaff(m.role) && <button className="boton boton-baja" onClick={() => setSheet('suspender')}>Suspender<span className="sr-only"> a {name}</span></button>}
        {m.status === 'suspendido' && <button className="boton boton-secundario" disabled={pending} onClick={() => run(() => readmit(m.id))}>Volver a admitir<span className="sr-only"> a {name}</span></button>}
      </div>
      {sheet === 'corregir' && <CorrectSheet member={m} onClose={() => setSheet(null)} />}
      {sheet === 'cargo' && m.role !== 'super' && <RoleSheet member={m} current={m.role} onClose={() => setSheet(null)} />}
      {sheet === 'nivel' && <LevelSheet member={m} name={name} onClose={() => setSheet(null)} />}
      <Confirm
        open={sheet === 'suspender'} onClose={() => setSheet(null)} title={`¿Suspendes a ${name}?`} yes="Suspender" no="Volver" danger
        reasonHint="Lo leerá la persona." action={(reason) => suspend(m.id, reason)}
      >
        <p>Dejará de ver los partidos y se le dará de baja de los que tenga por jugar.</p>
      </Confirm>
    </li>
  );
}

type ListProps = { members: ReadonlyArray<MemberView>; canName: boolean; meId: string };

function MemberList({ members, canName, meId }: ListProps) {
  return <ul className="flex flex-col gap-3">{members.map((m) => <MemberRow key={m.id} member={m} canName={canName} isMe={m.id === meId} />)}</ul>;
}

/** Quién ayuda a llevar la app. Solo lo ve el superadministrador. */
export function Team({ members, meId }: Omit<ListProps, 'canName'>) {
  return (
    <>
      <p>Personas que ayudan a llevar Pádel Náutico. Solo un superadministrador puede dar y quitar cargos.</p>
      <MemberList members={members} canName meId={meId} />
      <Link href="/app/admin?seccion=socios" className="boton boton-principal self-start">Buscar a otra persona</Link>
    </>
  );
}

export function MemberSearch({ text, members, meId, canName, onlyAbsent }: ListProps & { text: string; onlyAbsent: boolean }) {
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
      <Link
        href={`/app/admin?seccion=socios${onlyAbsent ? '' : '&ausencias=1'}`} scroll={false} role="switch" aria-checked={onlyAbsent}
        className="flex min-h-12 items-center gap-3 self-start font-semibold"
      >
        <span className="interruptor" aria-hidden="true" />Con ausencias
      </Link>
      {members.length === 0
        ? <Empty>{onlyAbsent ? 'Nadie tiene ausencias marcadas.' : 'No encontramos a nadie con esos datos.'}</Empty>
        : <MemberList members={members} canName={canName} meId={meId} />}
      {members.length === 50 && <p>Hay más. Busca por nombre o número para encontrarlos.</p>}
    </>
  );
}
