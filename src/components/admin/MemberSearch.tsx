'use client';
import { useState } from 'react';
import Link from 'next/link';
import Form from 'next/form';
import { adjustLevel, correctMember, readmit, suspend } from '@/app/actions/members';
import { Absences } from './Absences';
import type { AbsenceView } from '@/lib/view/absences';
import { Confirm } from '@/components/ui/Confirm';
import { Empty, ErrorText } from '@/components/ui/Notice';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { useAct } from '@/components/ui/useAct';
import type { MemberStatus } from '@/lib/store/types';

type Row = Readonly<{ id: string; status: MemberStatus; firstName: string; lastName: string; memberNumber: string; email: string; level: string | null; absences: ReadonlyArray<AbsenceView> }>;
const STATUS: Record<MemberStatus, string> = {
  pendiente: 'Pendiente', aprobado: 'Aprobado', rechazado: 'Rechazado', suspendido: 'Suspendido', borrado: 'Dado de baja',
};

function CorrectSheet({ member: m, onClose }: { member: Row; onClose: () => void }) {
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

function LevelSheet({ member: m, name, onClose }: { member: Row; name: string; onClose: () => void }) {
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

function MemberRow({ member: m, isMe }: { member: Row; isMe: boolean }) {
  const [sheet, setSheet] = useState<'corregir' | 'nivel' | 'suspender' | null>(null);
  const { run, pending, error } = useAct();
  const name = `${m.firstName} ${m.lastName}`;
  return (
    <li className="tarjeta flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="break-words font-sans text-base font-semibold">{name}</h3>
          <p className="break-all text-menor text-tinta-suave">Socio {m.memberNumber} · {m.email}</p>
          {m.level && <p className="cifras text-menor">Nivel {m.level}</p>}
        </div>
        <span className={`px-2 text-etiqueta font-semibold ${m.status === 'aprobado' ? 'bg-brote' : 'bg-cielo-suave'}`}>{STATUS[m.status]}</span>
      </div>
      <Absences memberId={m.id} name={name} list={m.absences} />
      <ErrorText>{error}</ErrorText>
      <div className="flex flex-wrap gap-3">
        <button className="boton boton-secundario" onClick={() => setSheet('corregir')}>Corregir datos<span className="sr-only"> de {name}</span></button>
        {m.status === 'aprobado' && m.level && !isMe && <button className="boton boton-secundario" onClick={() => setSheet('nivel')}>Ajustar nivel<span className="sr-only"> de {name}</span></button>}
        {m.status === 'aprobado' && !isMe && <button className="boton boton-baja" onClick={() => setSheet('suspender')}>Suspender<span className="sr-only"> a {name}</span></button>}
        {m.status === 'suspendido' && <button className="boton boton-secundario" disabled={pending} onClick={() => run(() => readmit(m.id))}>Volver a admitir<span className="sr-only"> a {name}</span></button>}
      </div>
      {sheet === 'corregir' && <CorrectSheet member={m} onClose={() => setSheet(null)} />}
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

type Props = { text: string; members: ReadonlyArray<Row>; meId: string; onlyAbsent: boolean };

export function MemberSearch({ text, members, meId, onlyAbsent }: Props) {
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
        : <ul className="flex flex-col gap-3">{members.map((m) => <MemberRow key={m.id} member={m} isMe={m.id === meId} />)}</ul>}
      {members.length === 50 && <p>Hay más. Busca por nombre o número para encontrarlos.</p>}
    </>
  );
}
