'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { sendLeaveReason } from '@/app/actions/farewell';
import { Choice } from '@/components/ui/Choice';
import { ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';
import { COMMENT_MAX, LEAVE_REASONS, type LeaveReason } from '@/lib/domain/farewell';

const OPTIONS = (Object.keys(LEAVE_REASONS) as LeaveReason[]).map((value) => ({ value, label: LEAVE_REASONS[value] }));

function Thanks() {
  const title = useRef<HTMLHeadingElement>(null);
  // El formulario desaparece: el foco pasa a lo que lo sustituye.
  useEffect(() => { title.current?.focus(); }, []);
  return (
    <>
      <h1 ref={title} tabIndex={-1} className="text-pagina outline-none">Gracias</h1>
      <p>Lo tendremos en cuenta. Si algún día quieres volver, puedes pedir el alta otra vez.</p>
    </>
  );
}

export function LeaveForm({ id }: { id: string }) {
  const [reason, setReason] = useState<LeaveReason | null>(null);
  const [comment, setComment] = useState('');
  const [sent, setSent] = useState(false);
  const { run, pending, error } = useAct();
  if (sent) return <Thanks />;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(() => sendLeaveReason(id, { reason, comment }), () => setSent(true));
  };
  return (
    <>
      <h1 className="text-pagina">¿Por qué te vas?</h1>
      <p>Tu cuenta ya está borrada. Esto nos ayuda a mejorar y se guarda sin tu nombre ni tu correo.</p>
      <form onSubmit={submit} className="flex flex-col gap-6">
        <Choice<LeaveReason> name="motivo" legend="El motivo principal" options={OPTIONS} value={reason} onChange={setReason} />
        <div>
          <label htmlFor="comentario" className="mb-1 block font-semibold">¿Qué tendría que cambiar? (opcional)</label>
          <p id="comentario-ayuda" className="mb-2 text-menor text-tinta-suave">Lo leerá el equipo de la app. No pongas nombres.</p>
          <textarea
            id="comentario" name="comentario" rows={4} maxLength={COMMENT_MAX} className="campo" aria-describedby="comentario-ayuda"
            value={comment} onChange={(e) => setComment(e.target.value)}
          />
        </div>
        <ErrorText>{error}</ErrorText>
        <button className="boton boton-principal" disabled={pending}>{pending ? 'Enviando…' : 'Enviar'}</button>
      </form>
    </>
  );
}
