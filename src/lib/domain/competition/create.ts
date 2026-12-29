/** Crear la competición y ampliar su inscripción. */
import { LEVEL_MAX, LEVEL_MIN, type LevelRange } from '../level';
import type { SameKind } from '../commands';
import { addDays, dayOf, isDay, weekdayOf, type Day } from '../time';
import { need, patchCompetition, step } from './base';
import { mondayFrom } from './draw';
import type { CompetitionState, Ctx, Format, Step } from './types';

export const PAIR_LIMITS = {
  liga: { min: 4, max: 24, initial: 12 },
  torneo: { min: 4, max: 16, initial: 8 },
} as const;
const NAME_MIN = 3;
const NAME_MAX = 40;
/** El comienzo va al menos estos días después del cierre. */
const START_GAP = 2;

export type CompetitionInput = Readonly<{
  id: string;
  format: Format;
  name: string;
  kind: SameKind;
  range?: LevelRange;
  maxPairs?: number;
  closesOn: Day;
  startsOn: Day;
  roundWeeks?: 1 | 2;
}>;

/** Primer error de los datos, o null. */
export function competitionError(input: CompetitionInput, now: number): string | null {
  const limits = PAIR_LIMITS[input.format];
  const name = input.name.trim().length;
  const max = input.maxPairs ?? limits.initial;
  const range = input.range ?? { min: LEVEL_MIN, max: LEVEL_MAX };
  if (name < NAME_MIN || name > NAME_MAX) return `El nombre tiene que tener entre ${NAME_MIN} y ${NAME_MAX} letras.`;
  if (range.min < LEVEL_MIN || range.max > LEVEL_MAX || range.min > range.max) return 'Revisa el nivel mínimo y el máximo.';
  if (!Number.isInteger(max) || max < limits.min || max > limits.max) {
    return `El máximo de parejas va de ${limits.min} a ${limits.max}.`;
  }
  if (![1, 2].includes(input.roundWeeks ?? 2)) return 'Cada ronda dura 1 o 2 semanas.';
  if (!isDay(input.closesOn) || input.closesOn < dayOf(now)) return 'Elige un cierre de inscripción de hoy en adelante.';
  if (!isDay(input.startsOn) || weekdayOf(input.startsOn) !== 'lunes') return 'La competición empieza en lunes.';
  if (input.startsOn < addDays(input.closesOn, START_GAP)) return 'Deja al menos 2 días entre el cierre y el comienzo.';
  return null;
}

export function createCompetition(input: CompetitionInput, actor: string, ctx: Ctx): CompetitionState {
  const error = competitionError(input, ctx.now);
  need(error === null, error ?? '');
  return {
    competition: {
      id: input.id,
      format: input.format,
      name: input.name.trim(),
      kind: input.kind,
      range: input.range ?? { min: LEVEL_MIN, max: LEVEL_MAX },
      maxPairs: input.maxPairs ?? PAIR_LIMITS[input.format].initial,
      closesOn: input.closesOn,
      startsOn: input.startsOn,
      roundWeeks: input.roundWeeks ?? 2,
      status: 'inscripcion',
      reason: null,
      winners: [],
      drawSeeds: [],
      closeNotified: false,
      createdBy: actor,
      createdAt: ctx.now,
      publishedAt: null,
      version: 1,
    },
    pairs: [],
    fixtures: [],
  };
}

export function extendRegistration(s: CompetitionState, closesOn: Day, ctx: Ctx): Step {
  const c = s.competition;
  need(c.status === 'inscripcion', 'La inscripción ya no se puede ampliar.');
  need(isDay(closesOn) && closesOn >= dayOf(ctx.now) && closesOn > c.closesOn, 'Elige un día posterior para el cierre.');
  const earliest = mondayFrom(addDays(closesOn, START_GAP));
  const startsOn = c.startsOn > earliest ? c.startsOn : earliest;
  return step(patchCompetition(s, { closesOn, startsOn, closeNotified: false }));
}
