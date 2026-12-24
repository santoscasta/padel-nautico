/** Ayudas compartidas: errores, búsquedas, copias y avisos. */
import { RuleError } from '../commands';
import { addDays, instant } from '../time';
import type {
  CompetitionState, Fixture, Notice, NoticeData, NoticeKind, Pair, Step,
} from './types';

export const fail = (text: string): never => { throw new RuleError(text); };
export function need(ok: boolean, text: string): void {
  if (!ok) fail(text);
}

export const step = (
  state: CompetitionState,
  notices: ReadonlyArray<Notice> = [],
  cancelMatches: ReadonlyArray<string> = [],
): Step => ({ state, notices, cancelMatches });

/** Encadena un paso con lo que haga `next` sobre su estado. */
export function chain(first: Step, next: (state: CompetitionState) => Step): Step {
  const second = next(first.state);
  return step(
    second.state,
    [...first.notices, ...second.notices],
    [...new Set([...first.cancelMatches, ...second.cancelMatches])],
  );
}

export function notice<K extends NoticeKind>(
  state: CompetitionState,
  kind: K,
  to: ReadonlyArray<string | null>,
  data: NoticeData[K],
  actor: string | null = null,
): ReadonlyArray<Notice> {
  const ids = [...new Set(to.filter((id): id is string => id !== null && id !== actor))];
  if (ids.length === 0) return [];
  const { id, name } = state.competition;
  return [{ kind, to: ids, data: { competitionId: id, competition: name, ...data } } as Notice];
}

export const pairById = (s: CompetitionState, id: string | null): Pair | null =>
  s.pairs.find((p) => p.id === id) ?? null;

export const membersOf = (s: CompetitionState, pairIds: ReadonlyArray<string | null>): ReadonlyArray<string> =>
  pairIds.flatMap((id) => pairById(s, id)?.players ?? []).filter((p): p is string => p !== null);

export const playersOf = (s: CompetitionState, f: Fixture): ReadonlyArray<string> =>
  membersOf(s, [f.home, f.away]);

export const sideOfMember = (s: CompetitionState, f: Fixture, memberId: string): string | null =>
  [f.home, f.away].find((id) => membersOf(s, [id]).includes(memberId)) ?? null;

export const fixtureById = (s: CompetitionState, id: string): Fixture =>
  s.fixtures.find((f) => f.id === id) ?? fail('Ese cruce no existe.');

export const patchFixture = (s: CompetitionState, id: string, patch: Partial<Fixture>): CompetitionState => ({
  ...s, fixtures: s.fixtures.map((f) => (f.id === id ? { ...f, ...patch } : f)),
});

export const patchPair = (s: CompetitionState, id: string, patch: Partial<Pair>): CompetitionState => ({
  ...s, pairs: s.pairs.map((p) => (p.id === id ? { ...p, ...patch } : p)),
});

export const patchCompetition = (
  s: CompetitionState,
  patch: Partial<CompetitionState['competition']>,
): CompetitionState => ({ ...s, competition: { ...s.competition, ...patch } });

export const isOpen = (f: Fixture): boolean => f.status !== 'jugado' && f.status !== 'decidido';

/** Instante en que acaba un día: las 00:00 del siguiente. */
export const endOf = (day: string): number => instant(addDays(day, 1), '00:00');

export const fixtureData = (f: Fixture) => ({ fixtureId: f.id, round: f.round, deadline: f.deadline });
