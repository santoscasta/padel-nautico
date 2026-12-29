import type { InputHTMLAttributes } from 'react';

type Props = InputHTMLAttributes<HTMLInputElement> & { name: string; label: string; hint?: string; error?: string };

export function TextField({ label, hint, error, name, ...input }: Props) {
  const describedBy = [error && `${name}-error`, hint && `${name}-ayuda`].filter(Boolean).join(' ') || undefined;
  return (
    <div>
      <label htmlFor={name} className="mb-1 block font-semibold">{label}</label>
      {hint && <p id={`${name}-ayuda`} className="mb-2 text-menor text-tinta-suave">{hint}</p>}
      <input id={name} name={name} className="campo" aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...input} />
      {error && <p id={`${name}-error`} className="mt-1 font-semibold text-casco">{error}</p>}
    </div>
  );
}
