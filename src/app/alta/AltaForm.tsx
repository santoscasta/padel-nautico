'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { requestAccess } from '@/app/actions/members';
import { Choice } from '@/components/ui/Choice';
import { ErrorText } from '@/components/ui/Notice';
import { TextField } from '@/components/ui/TextField';
import { useAct } from '@/components/ui/useAct';
import type { Gender } from '@/lib/domain/match';

export type AltaValues = Readonly<{ firstName: string; lastName: string; memberNumber: string; gender: Gender | null }>;
export const GENDERS = [
  { value: 'mujer', label: 'Mujer' }, { value: 'hombre', label: 'Hombre' }, { value: 'nd', label: 'Prefiero no decirlo' },
] as const;

export function AltaForm({ initial }: { initial: AltaValues }) {
  const [values, setValues] = useState(initial);
  const [adult, setAdult] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const { run, pending, error, fields } = useAct();
  const form = useRef<HTMLFormElement>(null);

  // Tras un error, el foco va al primer dato que hay que corregir.
  useEffect(() => {
    if (Object.keys(fields).length) form.current?.querySelector<HTMLElement>('[aria-invalid="true"], fieldset[aria-describedby] input')?.focus();
  }, [fields]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(() => requestAccess({ ...values, adult, privacy }));
  };
  const text = (name: 'firstName' | 'lastName' | 'memberNumber') => ({
    name, value: values[name], error: fields[name],
    onChange: (e: { target: { value: string } }) => setValues((v) => ({ ...v, [name]: e.target.value })),
  });

  return (
    <form ref={form} onSubmit={submit} noValidate className="flex flex-col gap-6">
      <TextField {...text('firstName')} label="Nombre" autoComplete="given-name" maxLength={40} />
      <TextField {...text('lastName')} label="Apellidos" autoComplete="family-name" maxLength={60} />
      <TextField
        {...text('memberNumber')} label="Número de socio (opcional)"
        hint="Está en tu carnet. Si no lo sabes, déjalo en blanco. Solo lo verá quien administra la app."
        autoComplete="off" autoCapitalize="characters" maxLength={14}
      />
      <div>
        <Choice<Gender>
          name="gender" legend="Para partidos masculinos, femeninos y mixtos" options={GENDERS} value={values.gender}
          onChange={(gender) => setValues((v) => ({ ...v, gender }))} error={fields.gender}
        />
        <p className="mt-2 text-menor text-tinta-suave">Decide en qué partidos puedes entrar. No se muestra en tu perfil, pero en un mixto se ve por la plaza que ocupas.</p>
      </div>
      <div className="flex flex-col gap-2">
        <label className="opcion">
          <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} aria-invalid={fields.adult ? true : undefined} />
          <span>Tengo 18 años o más</span>
        </label>
        {fields.adult && <ErrorText>{fields.adult}</ErrorText>}
        <label className="opcion">
          <input type="checkbox" checked={privacy} onChange={(e) => setPrivacy(e.target.checked)} aria-invalid={fields.privacy ? true : undefined} />
          <span>He leído la política de privacidad</span>
        </label>
        <Link href="/privacidad" target="_blank" className="enlace inline-flex min-h-12 items-center self-start">Leer la política de privacidad<span className="sr-only"> (se abre en otra pestaña)</span></Link>
        {fields.privacy && <ErrorText>{fields.privacy}</ErrorText>}
      </div>
      <ErrorText>{error}</ErrorText>
      <button className="boton boton-principal" disabled={pending}>{pending ? 'Enviando…' : 'Enviar solicitud'}</button>
    </form>
  );
}
