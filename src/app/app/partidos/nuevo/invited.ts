/** A quién llega la invitación según el nivel y el tipo, y quién se queda fuera al cambiarlos. */
import { inRange, type LevelRange } from '@/lib/domain/level';
import type { MatchKind } from '@/lib/domain/match';
import type { Companion } from './types';

type People = ReadonlyArray<Companion>;
type Rules = Readonly<{ open: boolean; range: LevelRange; kind: MatchKind }>;
export type Split = Readonly<{
  fitting: People;
  invited: People;
  /** Marcados que ya no encajan por el nivel. */
  offLevel: People;
  /** Marcados que ya no encajan por el tipo de partido. */
  offKind: People;
}>;

export function splitInvited(companions: People, picked: ReadonlyArray<string>, { open, range, kind }: Rules): Split {
  const levelOk = (c: Companion) => !open || (c.elo !== null && inRange(c.elo, range));
  const kindOk = (c: Companion) => !open || c.kinds.includes(kind);
  const chosen = companions.filter((c) => picked.includes(c.id));
  return {
    fitting: companions.filter((c) => levelOk(c) && kindOk(c)),
    invited: chosen.filter((c) => levelOk(c) && kindOk(c)),
    offLevel: chosen.filter((c) => !levelOk(c)),
    offKind: chosen.filter((c) => levelOk(c) && !kindOk(c)),
  };
}

/** La lista solo enseña a quien encaja: lo que se marque en ella no borra a los demás. */
export const choose = (picked: ReadonlyArray<string>, fitting: People, value: ReadonlyArray<string>): ReadonlyArray<string> =>
  [...picked.filter((id) => !fitting.some((c) => c.id === id)), ...value];
