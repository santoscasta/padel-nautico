import { eloOf } from '../../level';
import type { Joiner } from '../../match';
import { addDays, instant } from '../../time';
import { createCompetition, type CompetitionInput } from '../create';
import { publishDraw } from '../publish';
import { acceptPair, proposePair } from '../register';
import type { CompetitionState, Ctx, Elos, Fixture, Format, Notice, Step } from '../types';

export const CLOSES = '2027-01-08';
export const MONDAY = '2027-01-11';
export const at = (day: string, clock = '12:00'): number => instant(day, clock);
export const ADMIN = 'admin';
export const ctx = (now: number): Ctx => ({ now, admins: [ADMIN] });
export const BEFORE = ctx(at('2027-01-04'));
export const PUBLISH = ctx(at('2027-01-09'));

export const member = (id: string, elo = 1200): Joiner => ({ id, elo, level: 30, gender: 'mujer' });

export const input = (format: Format, patch: Partial<CompetitionInput> = {}): CompetitionInput => ({
  id: 'c1', format, name: 'Liga de Pádel Náutico', kind: 'todos', maxPairs: format === 'liga' ? 24 : 16,
  closesOn: CLOSES, startsOn: MONDAY, roundWeeks: 1, ...patch,
});

export const create = (format: Format, patch: Partial<CompetitionInput> = {}): CompetitionState =>
  createCompetition(input(format, patch), ADMIN, BEFORE);

/** Inscribe la pareja n: jugadoras «an» y «bn». */
export function enroll(state: CompetitionState, n: number, c: Ctx = ctx(BEFORE.now + n)): CompetitionState {
  const me = member(`a${n}`);
  const partner = member(`b${n}`);
  const proposed = proposePair(state, { pairId: `p${n}`, me, partner }, c).state;
  return acceptPair(proposed, `p${n}`, partner, me, c).state;
}

export const enrolled = (format: Format, count: number, patch: Partial<CompetitionInput> = {}): CompetitionState =>
  Array.from({ length: count }, (_, i) => i + 1).reduce((s, n) => enroll(s, n), create(format, patch));

/** La pareja 1 es la de más nivel, y así hacia abajo. */
export const elosFor = (count: number): Elos =>
  Object.fromEntries(Array.from({ length: count }, (_, i) => i + 1)
    .flatMap((n) => [[`a${n}`, eloOf(60 - n)], [`b${n}`, eloOf(60 - n)]]));

export const published = (format: Format, count: number): CompetitionState =>
  publishDraw(enrolled(format, count), elosFor(count), ADMIN, PUBLISH).state;

export const open = (s: CompetitionState): ReadonlyArray<Fixture> =>
  s.fixtures.filter((f) => f.status === 'sin_fecha');

export const fixture = (s: CompetitionState, id: string): Fixture => {
  const found = s.fixtures.find((f) => f.id === id);
  if (!found) throw new Error(`no existe ${id}`);
  return found;
};

export const playerOf = (s: CompetitionState, pairId: string | null): string =>
  s.pairs.find((p) => p.id === pairId)?.players[0] ?? '';

export const dayBefore = (day: string): string => addDays(day, -1);
export const kinds = (step: Pick<Step, 'notices'>): ReadonlyArray<Notice['kind']> => step.notices.map((n) => n.kind);
