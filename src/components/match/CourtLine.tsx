import { CircleAlert, CircleCheck, CircleDashed } from 'lucide-react';
import type { CourtView } from '@/lib/view/match-view';

const ICON = { sin_reservar: CircleDashed, reservada: CircleCheck, no_conseguida: CircleAlert } as const;
const COLOR = { sin_reservar: 'text-tinta-suave', reservada: 'text-cesped', no_conseguida: 'text-casco' } as const;

/** Cómo va la pista: siempre con texto; el icono solo ayuda a encontrarlo. */
export function CourtLine({ court }: { court: CourtView }) {
  const Icon = ICON[court.state];
  return (
    <span className={`inline-flex items-center gap-1.5 font-semibold ${COLOR[court.state]}`}>
      <Icon aria-hidden="true" size={18} className="flex-none" />{court.text}
    </span>
  );
}
