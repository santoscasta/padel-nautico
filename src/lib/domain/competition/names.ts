/** Cómo se llaman las rondas y los grupos. */
import { clockOf, dayLong, dayOf, dayShort, type Day } from '../time';
import type { CompetitionState } from './types';

const FROM_LAST = ['Final', 'Semifinales', 'Cuartos', 'Octavos'];

export const roundCount = (s: CompetitionState): number => Math.max(0, ...s.fixtures.map((f) => f.round));

export const roundName = (s: CompetitionState, round: number): string =>
  (s.competition.format === 'torneo' ? FROM_LAST[roundCount(s) - round] : null) ?? `Ronda ${round}`;

export const groupName = (group: number): string => `Grupo ${String.fromCharCode(65 + group)}`;

/** «sábado 26, 19:30» */
export const whenText = (ms: number): string => `${dayShort(dayOf(ms))}, ${clockOf(ms)}`;

/** «12 de marzo» */
export const dateText = (day: Day): string => dayLong(day).split(' ').slice(1).join(' ');

const LIST = new Intl.ListFormat('es', { type: 'conjunction' });
/** «Ana P. e Inés C.» */
export const pairText = (names: ReadonlyArray<string>): string => LIST.format(names);
