'use client';
import { useState } from 'react';
import Link from 'next/link';
import { createPairLink, proposePair } from '@/app/actions/competitions';
import { Choice } from '@/components/ui/Choice';
import { ErrorText } from '@/components/ui/Notice';
import { Sheet } from '@/components/ui/Sheet';
import { useAct } from '@/components/ui/useAct';

export type Partner = Readonly<{ id: string; name: string; hint?: string }>;
type Props = { id: string; partners: ReadonlyArray<Partner>; needsLevel: boolean };

/** «Inscribirme con mi pareja»: un compañero guardado o un enlace. */
export function Enroll({ id, partners, needsLevel }: Props) {
  const [open, setOpen] = useState(false);
  const [partner, setPartner] = useState<string | null>(null);
  const { run, pending, error, clear } = useAct();
  const close = () => { clear(); setOpen(false); };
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
      <button className="boton boton-principal w-full sm:w-auto sm:self-start" onClick={() => setOpen(true)}>Inscribirme con mi pareja</button>
      <Sheet open={open} onClose={close} title="¿Con quién juegas?">
        <p>Los socios verán vuestros nombres y resultados en esta competición.</p>
        {partners.length > 0 ? (
          <Choice
            name="pareja" legend="Tus compañeros" value={partner} onChange={setPartner}
            options={partners.map((p) => ({ value: p.id, label: p.name, hint: p.hint }))}
          />
        ) : <p className="text-tinta-suave">Ninguno de tus compañeros guardados puede jugar esta competición.</p>}
        <ErrorText>{error}</ErrorText>
        {partners.length > 0 && (
          <button className="boton boton-principal" disabled={pending || !partner} onClick={() => { if (partner) run(() => proposePair(id, partner), close); }}>
            {pending ? 'Enviando…' : 'Proponer pareja'}
          </button>
        )}
        <button className="boton boton-secundario" disabled={pending} onClick={() => run(() => createPairLink(id), close)}>Enviar enlace a mi pareja</button>
        <button className="enlace min-h-12" onClick={close}>Ahora no</button>
      </Sheet>
    </>
  );
}
