/** Lo que el perfil cuenta del nivel: qué viene después, la evolución y el balance. */
import { formatLevelFine, formatTenths, LEVEL_BANDS, levelExact, levelOf, PROVISIONAL_MATCHES } from '@/lib/domain/level';

type Move = Readonly<{ before: number; after: number }>;

/** El nivel se redondea a la décima: se llega al escalón media décima antes. */
const HALF = 0.5;
/** Siguiente escalón y lo que falta, o null en el último. */
export function nextBand(elo: number): Readonly<{ name: string; from: string; left: string }> | null {
  const next = LEVEL_BANDS.findLast((b) => b.from > levelOf(elo));
  if (!next) return null;
  const left = Math.max(0.01, (next.from - HALF) / 10 - levelExact(elo));
  return { name: next.name, from: formatTenths(next.from), left: left.toFixed(2).replace('.', ',') };
}

export const provisionalLeft = (rated: number): number => Math.max(0, PROVISIONAL_MATCHES - rated);

export type Trend = Readonly<{ points: ReadonlyArray<Readonly<{ x: number; y: number }>>; text: string }>;
const MIN_MOVES = 2;
const FLAT = 0.1;
/** Línea de evolución en una caja de 100 × 100. `moves`: del más reciente al más antiguo. */
export function trendOf(moves: ReadonlyArray<Move>): Trend | null {
  if (moves.length < MIN_MOVES) return null;
  const old = moves.toReversed();
  const values = [old[0].before, ...old.map((m) => m.after)].map(levelExact);
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const span = Math.max(high - low, FLAT);
  return {
    points: values.map((v, i) => ({ x: (i / (values.length - 1)) * 100, y: 100 - ((v - low) / span) * 100 })),
    text: `De ${formatLevelFine(old[0].before)} a ${formatLevelFine(moves[0].after)} en los últimos ${moves.length} cambios`,
  };
}

const ENOUGH = 3;
/** Los perdidos de los partidos que cuentan; con pocos partidos no se enseñan. */
export const lostOf = ({ rated, won }: Readonly<{ rated: number; won: number }>): number | null => (rated < ENOUGH ? null : Math.max(0, rated - won));
