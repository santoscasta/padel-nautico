'use client';
import { useState, type FormEvent } from 'react';
import { adminWithdrawPair, cancelCompetition, decideFixture, extendRegistration, publishCompetition } from '@/app/actions/competitions';
import { Confirm } from '@/components/ui/Confirm';
import { ErrorText } from '@/components/ui/Notice';
import { TextField } from '@/components/ui/TextField';
import { useAct } from '@/components/ui/useAct';

type Named = Readonly<{ id: string; name: string }>;

export function Publish({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="boton boton-principal self-start" onClick={() => setOpen(true)}>Publicar cruces</button>
      <Confirm open={open} onClose={() => setOpen(false)} title="¿Publicas los cruces?" yes="Publicar cruces" no="Volver" action={() => publishCompetition(id)}>
        <p>Avisaremos a todas las parejas. Después no se pueden cambiar.</p>
      </Confirm>
    </>
  );
}

export function Extend({ id, min }: { id: string; min: string }) {
  const [day, setDay] = useState(min);
  const { run, pending, error } = useAct();
  const submit = (e: FormEvent) => { e.preventDefault(); run(() => extendRegistration(id, day)); };
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField name={`cierre-${id}`} label="Nuevo cierre de inscripción" type="date" min={min} required value={day} onChange={(e) => setDay(e.target.value)} />
      <ErrorText>{error}</ErrorText>
      <button className="boton boton-secundario self-start" disabled={pending}>{pending ? 'Guardando…' : 'Ampliar la inscripción'}</button>
    </form>
  );
}

export function Cancel({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="boton boton-baja self-start" onClick={() => setOpen(true)}>Cancelar competición<span className="sr-only">: {name}</span></button>
      <Confirm
        open={open} onClose={() => setOpen(false)} title="¿Cancelas la competición?" yes="Cancelar competición" no="Volver" danger
        reasonHint="Lo leerán todas las parejas." action={(reason) => cancelCompetition(id, reason)}
      >
        <p>Se cancelan las fechas pendientes y se conserva lo jugado. No se puede deshacer.</p>
      </Confirm>
    </>
  );
}

export function WithdrawPair({ id, pair }: { id: string; pair: Named }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="enlace min-h-12 text-casco" aria-label={`Retirar pareja: ${pair.name}`} onClick={() => setOpen(true)}>Retirar pareja</button>
      <Confirm open={open} onClose={() => setOpen(false)} title="¿Retiras la pareja?" yes="Retirar pareja" no="Volver" danger action={() => adminWithdrawPair(id, pair.id)}>
        <p className="font-semibold">{pair.name}</p>
        <p>Se retira la pareja entera y no se puede deshacer.</p>
      </Confirm>
    </>
  );
}

export function MoreDays({ id, fixtureId, label }: { id: string; fixtureId: string; label?: string }) {
  const { run, pending, error } = useAct();
  return (
    <>
      <button className="boton boton-secundario" aria-label={label && `Dar 7 días más: ${label}`} disabled={pending} onClick={() => run(() => decideFixture(id, fixtureId, { type: 'mas_dias' }))}>Dar 7 días más</button>
      <ErrorText>{error}</ErrorText>
    </>
  );
}

type DecideProps = { id: string; fixtureId: string; options: ReadonlyArray<Named>; canSkip: boolean };
type Verdict = Readonly<{ title: string; text: string; yes: string; decision: { type: 'gana'; pairId: string } | { type: 'sin_jugar' } }>;

const wins = (p: Named): Verdict => ({
  title: `¿Gana ${p.name}?`, yes: 'Dar por ganado', decision: { type: 'gana', pairId: p.id },
  text: 'Cuenta como 6-0, 6-0 y no mueve el nivel. No se puede deshacer.',
});
const SKIP: Verdict = {
  title: '¿Lo dejas sin jugar?', yes: 'Dejar sin jugar', decision: { type: 'sin_jugar' }, text: 'Ninguna pareja suma puntos. No se puede deshacer.',
};

export function Decide({ id, fixtureId, options, canSkip }: DecideProps) {
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  return (
    <div className="flex flex-wrap gap-3">
      {options.map((p) => <button key={p.id} className="boton boton-secundario" onClick={() => setVerdict(wins(p))}>Gana {p.name}</button>)}
      <MoreDays id={id} fixtureId={fixtureId} />
      {canSkip && <button className="boton boton-baja" onClick={() => setVerdict(SKIP)}>Dejar sin jugar</button>}
      <Confirm
        open={verdict !== null} onClose={() => setVerdict(null)} title={verdict?.title ?? ''} yes={verdict?.yes ?? ''} no="Volver" irreversible
        action={() => decideFixture(id, fixtureId, verdict?.decision)}
      >
        <p>{verdict?.text}</p>
      </Confirm>
    </div>
  );
}
