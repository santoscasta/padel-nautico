'use client';
/** Hojas que se abren desde la ficha de un socio. */
import { useState } from 'react';
import type { Result } from '@/app/actions/run';
import { adjustLevel, correctMember, setRole, suspend } from '@/app/actions/members';
import { Choice, type Option } from '@/components/ui/Choice';
import { Confirm } from '@/components/ui/Confirm';
import { ErrorText } from '@/components/ui/Notice';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { useAct } from '@/components/ui/useAct';
import { ROLE_NAMES, type MemberRole } from '@/lib/domain/roles';
import type { MemberView } from '@/lib/view/admin-members';

/** `tell` cuenta lo hecho dentro de la ficha: el aviso general quedaría tapado por ella. */
export type SheetProps = { member: MemberView; onClose: () => void; tell: (work: Promise<Result>) => Promise<Result> };

const ROLE_OPTIONS: ReadonlyArray<Option<MemberRole>> = [
  { value: 'socio', label: 'Sin cargo', hint: 'Juega como cualquier socio.' },
  { value: 'gestor', label: ROLE_NAMES.gestor, hint: 'Aprueba altas y decide resultados sin acuerdo.' },
  { value: 'admin', label: ROLE_NAMES.admin, hint: 'Además lleva socios y niveles, horas, partidos, torneos y liga.' },
];

export function RoleSheet({ member: m, current, onClose, tell }: SheetProps & { current: MemberRole }) {
  const [role, choose] = useState<MemberRole>(current);
  return (
    <Confirm
      open onClose={onClose} title={`Cargo de ${m.name}`} yes="Guardar cargo" no="Volver"
      disabled={role === current} action={() => tell(setRole(m.id, role))}
    >
      <Choice name="cargo" legend="Cargo" hideLegend options={ROLE_OPTIONS} value={role} onChange={choose} />
      <p className="text-menor text-tinta-suave">Vale desde este momento y le llegará un aviso.</p>
    </Confirm>
  );
}

export function CorrectSheet({ member: m, onClose, tell }: SheetProps) {
  const [values, setValues] = useState({ firstName: m.firstName, lastName: m.lastName, memberNumber: m.memberNumber });
  const { run, pending, error, fields } = useAct();
  const field = (name: keyof typeof values) => ({
    name, value: values[name], error: fields[name],
    onChange: (e: { target: { value: string } }) => setValues((v) => ({ ...v, [name]: e.target.value })),
  });
  return (
    <Sheet open onClose={onClose} title={`Corregir datos de ${m.name}`}>
      <form noValidate className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); run(() => tell(correctMember(m.id, values)), onClose); }}>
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

export function LevelSheet({ member: m, onClose, tell }: SheetProps) {
  const [level, setLevel] = useState(m.level ?? '');
  return (
    <Confirm
      open onClose={onClose} title="Ajustar nivel" yes="Guardar nivel" no="Volver" disabled={level.trim() === '' || level === m.level}
      reasonHint="Lo leerá la persona." action={(reason) => tell(adjustLevel(m.id, level, reason))}
    >
      <p>{m.name} tiene ahora un {m.level}. Sus próximos partidos partirán del nivel nuevo; los ya jugados no cambian.</p>
      <TextField name="level" label="Nivel nuevo" hint="De 1,0 a 7,0." inputMode="decimal" autoComplete="off" maxLength={3} value={level} onChange={(e) => setLevel(e.target.value)} />
    </Confirm>
  );
}

export function SuspendSheet({ member: m, onClose, tell }: SheetProps) {
  return (
    <Confirm
      open onClose={onClose} title={`¿Suspendes a ${m.name}?`} yes="Suspender" no="Volver" danger
      reasonHint="Lo leerá la persona." action={(reason) => tell(suspend(m.id, reason))}
    >
      <p>Dejará de ver los partidos y se le dará de baja de los que tenga por jugar.</p>
    </Confirm>
  );
}
