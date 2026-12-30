'use client';
import { Minus, Plus } from 'lucide-react';

const MAX_GAMES = 7;
const clean = (n: number) => Math.max(0, Math.min(MAX_GAMES, Number.isFinite(n) ? Math.trunc(n) : 0));

/** Lo que oye quien usa lector de pantalla al pulsar + o −. */
export const gamesSaid = (set: number, who: string, games: number): string => `Set ${set}, ${who}: ${games} ${games === 1 ? 'juego' : 'juegos'}`;

type Props = { set: number; who: string; value: number; onChange: (n: number) => void; onStep: (said: string) => void };

/** Juegos de una pareja en un set. En los topes, los botones no se apagan: soltarían el foco. */
export function Games({ set, who, value, onChange, onStep }: Props) {
  const button = 'grid size-12 flex-none place-items-center rounded-campo border-[1.5px] border-borde bg-blanco hover:bg-niebla aria-disabled:cursor-not-allowed aria-disabled:border-linea aria-disabled:text-tinta-suave';
  const label = `set ${set}, ${who}`;
  const step = (by: 1 | -1) => {
    const games = clean(value + by);
    onChange(games);
    onStep(gamesSaid(set, who, games));
  };
  return (
    <div className="flex max-w-full flex-[1_1_9.5rem] flex-col items-center gap-2">
      <span className="text-center text-menor text-tinta-suave" aria-hidden="true">{who}</span>
      <div className="flex items-center gap-1.5">
        <button type="button" className={button} onClick={() => step(-1)} aria-disabled={value === 0 || undefined} aria-label={`Quitar un juego, ${label}`}><Minus aria-hidden="true" size={20} /></button>
        <input
          className="cifras h-12 w-10 min-w-0 rounded-campo text-center text-hora" inputMode="numeric" aria-label={`Juegos, ${label}`}
          value={value} onFocus={(e) => e.target.select()} onChange={(e) => onChange(clean(Number(e.target.value.slice(-1))))}
        />
        <button type="button" className={button} onClick={() => step(1)} aria-disabled={value === MAX_GAMES || undefined} aria-label={`Sumar un juego, ${label}`}><Plus aria-hidden="true" size={20} /></button>
      </div>
    </div>
  );
}
