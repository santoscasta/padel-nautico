'use client';
import { useState } from 'react';
import Link from 'next/link';
import { createPairLink, proposePair } from '@/app/actions/competitions';
import { Choice } from '@/components/ui/Choice';
import { ErrorText } from '@/components/ui/Notice';
import { Sheet } from '@/components/ui/Sheet';
import { useAct } from '@/components/ui/useAct';
import { VisibleToMembers } from './Visible';

export type Partner = Readonly<{ id: string; name: string; hint?: string }>;
type BaseProps = {
  id: string;
  partners: ReadonlyArray<Partner>;
  hasSaved: boolean;
  /** Si ya le han propuesto pareja: qué pasa con esa propuesta si busca otra. El aviso de quién lo ve ya está en la página. */
  received: string | null;
};

/** Un compañero guardado o un enlace. */
export function EnrollSheet({ id, partners, hasSaved, received, open, onClose }: BaseProps & { open: boolean; onClose: () => void }) {
  const [partner, setPartner] = useState<string | null>(null);
  const { run, pending, error, clear } = useAct();
  const close = () => { clear(); onClose(); };
  const hasPartners = partners.length > 0;
  return (
    <Sheet open={open} onClose={close} title={received ? 'Elegir otra pareja' : '¿Con quién juegas?'}>
      {received ? <p>{received}</p> : <VisibleToMembers />}
      {hasPartners ? (
        <Choice
          name="pareja" legend="Tus compañeros" value={partner} onChange={setPartner}
          options={partners.map((p) => ({ value: p.id, label: p.name, hint: p.hint }))}
        />
      ) : <p className="text-tinta-suave">{hasSaved
        ? 'Ninguno de tus compañeros guardados puede jugar esta competición.'
        : 'Aún no has guardado compañeros. Envía un enlace a tu pareja.'}</p>}
      <ErrorText>{error}</ErrorText>
      {hasPartners && (
        <button className="boton boton-principal" disabled={pending || !partner} onClick={() => { if (partner) run(() => proposePair(id, partner), close); }}>
          {pending ? 'Enviando…' : 'Proponer pareja'}
        </button>
      )}
      <button className={`boton ${hasPartners ? 'boton-secundario' : 'boton-principal'}`} disabled={pending} onClick={() => run(() => createPairLink(id), close)}>Enviar enlace a mi pareja</button>
      <button className="enlace min-h-12" onClick={close}>Ahora no</button>
    </Sheet>
  );
}

/** «Inscribirme con mi pareja». Si ya tiene una propuesta, lo primero es contestarla y esto queda en segundo plano. */
export function Enroll({ needsLevel, ...props }: BaseProps & { needsLevel: boolean }) {
  const [open, setOpen] = useState(false);
  if (needsLevel) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="font-semibold">Te falta el nivel para poder jugar.</p>
        <Link href="/nivel" className="boton boton-principal">Contestar cinco preguntas</Link>
      </div>
    );
  }
  return (
    <>
      {props.received
        ? <button className="enlace min-h-12 self-start" onClick={() => setOpen(true)}>Elegir otra pareja</button>
        : <button className="boton boton-principal w-full sm:w-auto sm:self-start" onClick={() => setOpen(true)}>Inscribirme con mi pareja</button>}
      <EnrollSheet {...props} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
