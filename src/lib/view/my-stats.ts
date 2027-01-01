/** «Mis estadísticas» del perfil: cómo le va a quien mira, solo con partidos que cuentan para el nivel. */
import { formatLevelFine } from '@/lib/domain/level';
import type { Match } from '@/lib/domain/match';
import { dayOf, monthOf } from '@/lib/domain/time';
import type { LevelEntry } from '@/lib/store/types';

export type Stat = Readonly<{ name: string; value: string }>;
type Entry = Pick<LevelEntry, 'outcome' | 'before' | 'after'>;
const ENOUGH = 3;

const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** Cuántos seguidos hay iguales al primero. */
function runOf(list: ReadonlyArray<Entry>): number {
  const end = list.findIndex((e) => e.outcome !== list[0].outcome);
  return end === -1 ? list.length : end;
}

function currentRun(played: ReadonlyArray<Entry>): string {
  const run = runOf(played);
  if (played[0].outcome === 'gana') return count(run, 'victoria', 'victorias');
  return played[0].outcome === 'pierde' ? count(run, 'derrota', 'derrotas') : 'Empate en el último';
}

const bestRun = (played: ReadonlyArray<Entry>): number =>
  played.reduce(({ best, now }, e) => {
    const next = e.outcome === 'gana' ? now + 1 : 0;
    return { best: Math.max(best, next), now: next };
  }, { best: 0, now: 0 }).best;

/** `entries`: del más reciente al más antiguo. Con pocos partidos devuelve null: no dirían nada. */
export function myStats(
  { rated, won }: Readonly<{ rated: number; won: number }>, entries: ReadonlyArray<Entry>, matches: ReadonlyArray<Match>, now: number,
): ReadonlyArray<Stat> | null {
  const played = entries.filter((e) => e.outcome !== 'ajuste');
  if (rated < ENOUGH || played.length === 0) return null;
  const today = dayOf(now);
  const thisMonth = matches.filter((m) => !['programado', 'cancelado'].includes(m.status) && m.day.slice(0, 7) === today.slice(0, 7));
  return [
    { name: 'Victorias', value: `${Math.round((100 * won) / rated)} %` },
    { name: 'Racha', value: currentRun(played) },
    { name: 'Mejor racha', value: count(bestRun(played), 'victoria', 'victorias') },
    { name: 'Tu mejor nivel', value: formatLevelFine(Math.max(...entries.flatMap((e) => [e.before, e.after]))) },
    { name: `Partidos en ${monthOf(today)}`, value: String(thisMonth.length) },
  ];
}
