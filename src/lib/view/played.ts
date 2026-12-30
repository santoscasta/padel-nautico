import { winnerOf, type SetScore, type Side } from '@/lib/domain/score';

/** Cómo le fue a quien mira. */
export function outcomeText(sets: ReadonlyArray<SetScore>, mine: Side): 'Ganaste' | 'Perdiste' | 'Empate' {
  const winner = winnerOf(sets);
  if (!winner) return 'Empate';
  return winner === mine ? 'Ganaste' : 'Perdiste';
}
