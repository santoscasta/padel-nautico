'use client';
import type { ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { cn } from '@/lib/utils/cn';

export function SubmitButton({ children, pendingText = 'Guardando…', className }: { children: ReactNode; pendingText?: string; className?: string }) {
  const { pending } = useFormStatus();
  return <button disabled={pending} className={cn('boton boton-principal', className)}>{pending ? pendingText : children}</button>;
}
