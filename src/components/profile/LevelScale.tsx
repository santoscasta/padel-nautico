import { isProvisional, levelExact } from '@/lib/domain/level';
import { cn } from '@/lib/utils/cn';

const STEPS = [1, 2, 3, 4, 5, 6] as const;

/** Escala de 1 a 7 en seis tramos, llena hasta tu nivel. A rayas mientras es provisional. El número va aparte, en texto. */
export function LevelScale({ elo, rated, rise = false }: { elo: number; rated: number; rise?: boolean }) {
  const level = levelExact(elo);
  return (
    <div className={cn('escala', isProvisional(rated) && 'escala-provisional', rise && 'escala-sube')} aria-hidden="true">
      <div className="escala-tramos">
        {STEPS.map((from) => (
          <span key={from} className="escala-tramo">
            <span className="escala-agua" style={{ width: `${Math.min(1, Math.max(0, level - from)) * 100}%` }} />
          </span>
        ))}
      </div>
      <div className="escala-numeros cifras">{[...STEPS, 7].map((n) => <span key={n}>{n}</span>)}</div>
    </div>
  );
}
