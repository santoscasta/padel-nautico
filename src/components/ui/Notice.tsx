import type { ReactNode } from 'react';
import { CircleAlert, Info } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

export function ErrorText({ children, id }: { children: ReactNode; id?: string }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="flex items-start gap-2 font-semibold text-casco">
      <CircleAlert aria-hidden="true" size={20} className="mt-0.5 flex-none" /><span className="min-w-0">{children}</span>
    </p>
  );
}

const TONES = { aviso: 'bg-oro-suave', info: 'bg-cielo-suave', bien: 'bg-brote' } as const;

export function Banner({ children, tone = 'info', role }: { children: ReactNode; tone?: keyof typeof TONES; role?: 'status' }) {
  return (
    <div role={role} className={cn('flex items-start gap-3 rounded-campo px-4 py-3', TONES[tone])}>
      <Info aria-hidden="true" size={22} className="mt-0.5 flex-none" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function Empty({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="tarjeta flex flex-col items-start gap-4 p-6">
      <p>{children}</p>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </div>
  );
}
