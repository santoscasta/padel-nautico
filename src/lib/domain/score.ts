export type SetScore = Readonly<{ a: number; b: number }>;
export type Side = 'a' | 'b';

const finished = ({ a, b }: SetScore): boolean => {
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  return (hi === 6 && lo <= 4) || (hi === 7 && (lo === 5 || lo === 6));
};

const unfinished = ({ a, b }: SetScore): boolean => a <= 6 && b <= 6 && !finished({ a, b });

export const isFinishedSet = finished;

/** Devuelve el texto del primer error, o null si el tanteo es posible. */
export function scoreError(sets: ReadonlyArray<SetScore>): string | null {
  if (sets.length < 1 || sets.length > 3) return 'Apunta entre uno y tres sets.';
  if (sets.some((s) => ![s.a, s.b].every((n) => Number.isInteger(n) && n >= 0 && n <= 7))) {
    return 'Los juegos de un set van de 0 a 7.';
  }
  if (sets.every((s) => s.a + s.b === 0)) return 'Apunta al menos un juego.';
  if (sets.some((s) => s.a + s.b === 0)) return 'Quita los sets que no se jugaron.';
  for (const [i, s] of sets.entries()) {
    if (finished(s)) continue;
    if (!unfinished(s)) return `Revisa el set ${i + 1}: ${s.a}–${s.b} no es un final posible.`;
    if (i < sets.length - 1) return 'Solo el último set puede quedar sin terminar.';
  }
  if (sets.length === 3) {
    const [first, second] = sets;
    if (first.a > first.b === second.a > second.b) return 'Con dos sets ganados no hay tercero.';
  }
  return null;
}

/** Más sets completos; si van igualados, quien vaya por delante en el set sin terminar; si no, empate. */
export function winnerOf(sets: ReadonlyArray<SetScore>): Side | null {
  const done = sets.filter(finished);
  const a = done.filter((s) => s.a > s.b).length;
  const b = done.length - a;
  if (a !== b) return a > b ? 'a' : 'b';
  const last = sets.at(-1);
  if (!last || finished(last) || last.a === last.b) return null;
  return last.a > last.b ? 'a' : 'b';
}

export const scoreText = (sets: ReadonlyArray<SetScore>, flip = false): string =>
  sets.map((s) => (flip ? `${s.b}-${s.a}` : `${s.a}-${s.b}`)).join(', ');
