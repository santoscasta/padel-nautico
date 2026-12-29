import { clampElo, isProvisional } from './level';
import type { Side } from './score';

const K_NEW = 48;
const K_STABLE = 32;

export type Rated = Readonly<{ id: string; elo: number; rated: number }>;
export type LevelChange = Readonly<{
  memberId: string;
  before: number;
  after: number;
  outcome: 'gana' | 'pierde' | 'empata';
}>;

export const expected = (own: number, other: number): number => 1 / (1 + 10 ** ((other - own) / 400));

const mean = (team: ReadonlyArray<Rated>): number =>
  team.reduce((sum, p) => sum + p.elo, 0) / team.length;

/** Nuevo ELO de los cuatro. Un empate no mueve a nadie. */
export function rate(
  teamA: ReadonlyArray<Rated>,
  teamB: ReadonlyArray<Rated>,
  winner: Side | null,
): ReadonlyArray<LevelChange> {
  const chanceA = expected(mean(teamA), mean(teamB));
  const change = (p: Rated, side: Side): LevelChange => {
    if (!winner) return { memberId: p.id, before: p.elo, after: p.elo, outcome: 'empata' };
    const won = winner === side;
    const chance = side === 'a' ? chanceA : 1 - chanceA;
    const k = isProvisional(p.rated) ? K_NEW : K_STABLE;
    return {
      memberId: p.id,
      before: p.elo,
      after: clampElo(p.elo + k * ((won ? 1 : 0) - chance)),
      outcome: won ? 'gana' : 'pierde',
    };
  };
  return [...teamA.map((p) => change(p, 'a')), ...teamB.map((p) => change(p, 'b'))];
}
