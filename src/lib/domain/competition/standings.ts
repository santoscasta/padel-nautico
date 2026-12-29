/** Clasificación de la liga (§9.4) y validación del tanteo de un cruce. */
import { isFinishedSet, scoreError, winnerOf, type SetScore } from '../score';
import type { CompetitionState, Fixture, Format, Pair, Result } from './types';

const WIN_POINTS = 3;
const DRAW_POINTS = 1;
export const TEXT_NEEDS_WINNER = 'En el torneo tiene que haber ganador. Si acabáis igualados, un último juego lo decide.';

export function competitionScoreError(format: Format, sets: ReadonlyArray<SetScore>): string | null {
  return scoreError(sets) ?? (format === 'torneo' && winnerOf(sets) === null ? TEXT_NEEDS_WINNER : null);
}

export type Row = Readonly<{
  pairId: string;
  position: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  points: number;
  setsFor: number;
  setsAgainst: number;
  gamesFor: number;
  gamesAgainst: number;
  retired: boolean;
  /** Su puesto lo ha decidido el sorteo. */
  byDraw: boolean;
}>;

/** FNV-1a: el mismo texto da siempre el mismo número. */
function hash(text: string): number {
  return [...text].reduce((h, char) => Math.imul(h ^ char.charCodeAt(0), 16_777_619) >>> 0, 2_166_136_261);
}

export const drawSeedFor = (s: CompetitionState, group: number): number =>
  hash(JSON.stringify([
    s.competition.id, group,
    s.fixtures.filter((f) => f.group === group).map((f) => [f.id, f.result, f.since]),
  ]));

type Played = Readonly<{ fixture: Fixture; result: Result }>;

/** Lo que cuenta en la tabla: resultados cerrados o decididos a favor de alguien, sin parejas anuladas. */
function counted(s: CompetitionState, pairs: ReadonlyArray<Pair>, group: number): ReadonlyArray<Played> {
  const ids = new Set(pairs.map((p) => p.id));
  return s.fixtures.flatMap((fixture) => {
    const { result, home, away } = fixture;
    const counts = fixture.group === group && result !== null && (!result.unplayed || result.winner !== null)
      && ids.has(home ?? '') && ids.has(away ?? '');
    return counts ? [{ fixture, result }] : [];
  });
}

const pointsOf = (result: Result, pairId: string): number =>
  (result.winner === pairId ? WIN_POINTS : result.winner === null ? DRAW_POINTS : 0);

const sum = (values: ReadonlyArray<number>): number => values.reduce((total, v) => total + v, 0);

function rowOf(pair: Pair, games: ReadonlyArray<Played>): Row {
  const own = games.filter(({ fixture }) => fixture.home === pair.id || fixture.away === pair.id);
  const sets = own.flatMap(({ fixture, result }) =>
    result.sets.map((s) => (fixture.home === pair.id ? s : { a: s.b, b: s.a })));
  const done = sets.filter(isFinishedSet);
  return {
    pairId: pair.id,
    position: 0,
    played: own.length,
    won: own.filter((g) => g.result.winner === pair.id).length,
    drawn: own.filter((g) => g.result.winner === null).length,
    lost: own.filter((g) => g.result.winner !== null && g.result.winner !== pair.id).length,
    points: sum(own.map((g) => pointsOf(g.result, pair.id))),
    setsFor: done.filter((s) => s.a > s.b).length,
    setsAgainst: done.filter((s) => s.b > s.a).length,
    gamesFor: sum(sets.map((s) => s.a)),
    gamesAgainst: sum(sets.map((s) => s.b)),
    retired: pair.status === 'retirada',
    byDraw: false,
  };
}

/** Puntos en los partidos entre las que empatan a puntos. */
function headToHead(row: Row, rows: ReadonlyArray<Row>, games: ReadonlyArray<Played>): number {
  const tied = new Set(rows.filter((r) => r.points === row.points).map((r) => r.pairId));
  return sum(games
    .filter(({ fixture: f }) => tied.has(f.home ?? '') && tied.has(f.away ?? '')
      && (f.home === row.pairId || f.away === row.pairId))
    .map((g) => pointsOf(g.result, row.pairId)));
}

export function standings(s: CompetitionState, group: number): ReadonlyArray<Row> {
  const pairs = s.pairs.filter((p) => p.group === group && !p.annulled);
  const games = counted(s, pairs, group);
  const rows = pairs.map((p) => rowOf(p, games));
  const seed = s.competition.drawSeeds[group] ?? null;
  const keys = new Map(rows.map((r) => [r.pairId, [
    r.points, headToHead(r, rows, games), r.setsFor - r.setsAgainst, r.gamesFor - r.gamesAgainst,
  ]]));
  const compare = (a: Row, b: Row): number => {
    const [x, y] = [keys.get(a.pairId) ?? [], keys.get(b.pairId) ?? []];
    return x.map((v, i) => y[i] - v).find((d) => d !== 0) ?? 0;
  };
  const lot = (r: Row): number => (seed === null ? 0 : hash(`${seed}:${r.pairId}`));
  // Hasta el sorteo, las empatadas comparten puesto y van por inscripción: el orden por nivel no se enseña.
  const enrolledAt = (r: Row): number => pairs.find((p) => p.id === r.pairId)?.acceptedAt ?? 0;
  const sorted = [...rows].sort((a, b) =>
    compare(a, b) || lot(a) - lot(b) || enrolledAt(a) - enrolledAt(b) || a.pairId.localeCompare(b.pairId));
  return sorted
    .map((r, i) => ({
      ...r,
      position: seed === null ? sorted.findIndex((o) => compare(o, r) === 0) + 1 : i + 1,
      byDraw: seed !== null && rows.some((o) => o.pairId !== r.pairId && compare(o, r) === 0),
    }));
}
