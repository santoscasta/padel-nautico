import { formatLevelFine, isProvisional, levelExact } from '@/lib/domain/level';
import { cn } from '@/lib/utils/cn';

/** Regla de calado: el agua llega hasta tu nivel. */
export function Calado({ elo, rated, rise = false }: { elo: number; rated: number; rise?: boolean }) {
  const at = ((levelExact(elo) - 1) / 6) * 100;
  const soft = isProvisional(rated);
  return (
    <div className={cn('calado', soft && 'calado-provisional', rise && 'calado-sube')} aria-hidden="true">
      <span className="calado-numero cifras" style={{ left: `${at}%`, transform: `translateX(-${at}%)` }}>
        {soft && '≈'}{formatLevelFine(elo)}
      </span>
      <div className="calado-barra">
        <div className="calado-agua" style={{ width: `${at}%` }} />
        <div className="calado-marca" style={{ left: `${at}%`, top: -8, height: 28 }} />
      </div>
      <div className="calado-escala">{[1, 2, 3, 4, 5, 6, 7].map((n) => <span key={n} className="cifras">{n}</span>)}</div>
    </div>
  );
}
