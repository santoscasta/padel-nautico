/** Resultado sin acuerdo: en qué discrepan las dos versiones y qué pasaría al validar cada una. */
import { closeWith, type Ctx } from '@/lib/domain/advance';
import { ELO_MIN, formatLevelFine } from '@/lib/domain/level';
import type { Match, Proposal, Teams } from '@/lib/domain/match';
import { scoreText, winnerOf, type SetScore } from '@/lib/domain/score';
import { fullName, shortName } from '@/lib/service/deps';
import type { People } from './match-view';
import { joinNames } from './text';

/** Lo que no coincide con la otra versión. `sets`, por posición, para señalarlos en el marcador. */
export type Mismatch = Readonly<{ sets: ReadonlyArray<number>; text: string }>;
export type LevelMove = Readonly<{ id: string; name: string; before: string; after: string }>;
export type Verdict = Readonly<{
  /** «Validar 6–2, 7–5 · Gana la pareja de Pablo y Raúl» */
  label: string;
  score: string;
  versus: string;
  levels: ReadonlyArray<LevelMove>;
  /** Por qué no se mueve el nivel, si no se mueve. */
  still: string | null;
}>;
export type Version = Verdict & Readonly<{ proposal: Proposal; mismatch: Mismatch | null }>;
export type Review = Readonly<{ summary: string; first: Version; second: Version }>;

type Pair = Teams['a'];
const samePair = (x: Pair, y: Pair): boolean => x.every((id) => y.includes(id));
const flipped = (sets: ReadonlyArray<SetScore>): ReadonlyArray<SetScore> => sets.map(({ a, b }) => ({ a: b, b: a }));

/** La misma versión contada desde el lado de la otra, o null si las parejas son distintas. */
function alignTo(teams: Teams, p: Proposal): Proposal | null {
  if (samePair(p.teams.a, teams.a)) return { ...p, teams };
  return samePair(p.teams.a, teams.b) ? { ...p, teams, sets: flipped(p.sets) } : null;
}

function differentSets(x: ReadonlyArray<SetScore>, y: ReadonlyArray<SetScore>): ReadonlyArray<number> {
  return Array.from({ length: Math.max(x.length, y.length) }, (_, i) => i)
    .filter((i) => x[i]?.a !== y[i]?.a || x[i]?.b !== y[i]?.b);
}

const numbers = (sets: ReadonlyArray<number>): string => joinNames(sets.map((i) => String(i + 1)));

function mismatchIn(count: number, sets: ReadonlyArray<number>): Mismatch | null {
  if (sets.length === 0) return null;
  const absent = sets.filter((i) => i >= count);
  const text = sets.length === 1 ? `No coincide: set ${numbers(sets)}` : `No coinciden: sets ${numbers(sets)}`;
  const note = absent.length === 0 ? '' : ` (${absent.length === 1 ? 'el' : 'los'} ${numbers(absent)} no ${absent.length === 1 ? 'está' : 'están'} en esta versión)`;
  return { sets: sets.filter((i) => i < count), text: `${text}${note}` };
}

/** Nombres de pila; si dos de los cuatro se llaman igual, con la inicial del apellido. */
function pairNamer(m: Match, people: People): (pair: Pair) => string {
  const first = m.players.map((p) => people.get(p.memberId)?.firstName).filter(Boolean);
  const isClear = new Set(first).size === first.length;
  return (pair) => joinNames(pair.map((id) => (isClear && people.get(id)?.firstName) || shortName(people.get(id))));
}

const contextOf = (people: People, now: number): Ctx => ({
  now, admins: [],
  person: (id) => {
    const p = people.get(id);
    return { id, name: shortName(p), elo: p?.elo ?? ELO_MIN, rated: p?.rated ?? 0, gender: p?.gender ?? 'nd' };
  },
});

function stillText(m: Match, p: Proposal): string | null {
  if (m.friendly) return 'Era un amistoso: no mueve el nivel de nadie.';
  return winnerOf(p.sets) === null ? 'Es un empate: no mueve el nivel de nadie.' : null;
}

type Shown = Readonly<{ stored: Proposal; shown: Proposal; samePairs: boolean }>;

/** El nivel sale de cerrar el partido de verdad con la versión guardada, no de la que se enseña. */
function verdictOf(m: Match, { stored, shown, samePairs }: Shown, people: People, now: number): Verdict {
  const names = pairNamer(m, people);
  const { a, b } = shown.teams;
  const winner = winnerOf(shown.sets);
  const draw = samePairs ? 'Empate' : `Empate de ${names(a)} contra ${names(b)}`;
  const score = scoreText(shown.sets).replaceAll('-', '–');
  const still = stillText(m, stored);
  const full = (pair: Pair) => joinNames(pair.map((id) => fullName(people.get(id))));
  return {
    label: `Validar ${score} · ${winner ? `Gana la pareja de ${names(shown.teams[winner])}` : draw}`,
    score, versus: `${full(a)} contra ${full(b)}`, still,
    levels: still ? [] : closeWith(m, stored, contextOf(people, now)).levels.map((l) => ({
      id: l.memberId, name: fullName(people.get(l.memberId)), before: formatLevelFine(l.before), after: formatLevelFine(l.after),
    })),
  };
}

function summaryOf(sets: ReadonlyArray<number>, samePairs: boolean): string {
  if (!samePairs) return 'No coinciden las parejas. Mira quién jugó con quién en cada versión.';
  if (sets.length === 0) return 'Las dos versiones apuntan lo mismo.';
  return sets.length === 1 ? `No coincide el set ${numbers(sets)}.` : `No coinciden los sets ${numbers(sets)}.`;
}

export function reviewOf(m: Match, people: People, now: number): Review | null {
  const { proposal, counter } = m;
  if (!proposal || !counter) return null;
  const aligned = alignTo(proposal.teams, counter);
  const samePairs = aligned !== null;
  const shown = aligned ?? counter;
  const sets = samePairs ? differentSets(proposal.sets, shown.sets) : [];
  const version = (stored: Proposal, seen: Proposal): Version => ({
    ...verdictOf(m, { stored, shown: seen, samePairs }, people, now), proposal: seen,
    mismatch: samePairs ? mismatchIn(seen.sets.length, sets) : { sets: [], text: 'No coinciden las parejas' },
  });
  return { summary: summaryOf(sets, samePairs), first: version(proposal, proposal), second: version(counter, shown) };
}
