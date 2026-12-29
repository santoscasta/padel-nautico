/** Ausencias: información para los administradores. No tocan ni el resultado ni el nivel. */
import { isPlayer, type Match } from './match';
import { DAY_MS, HOUR, MINUTE, startOf } from './time';

export const ABSENCES_TO_WARN = 3;
export const ABSENCE_WINDOW_MS = 90 * DAY_MS;
export const ABSENCE_KEPT_MS = 180 * DAY_MS;
const OPENS_MS = 15 * MINUTE;
const CLOSES_MS = 72 * HOUR;
export const TEXT_ABSENCE_CLOSED = 'El plazo para marcarlo ha terminado.';

/** Marca de una persona sobre otra en un partido. */
export type Absence = Readonly<{ matchId: string; memberId: string; by: string; matchStart: number; dismissed: boolean }>;

export const canReportAbsence = (m: Match, id: string, now: number): boolean =>
  m.status !== 'programado' && m.status !== 'cancelado' && isPlayer(m, id)
  && now >= startOf(m) + OPENS_MS && now <= startOf(m) + CLOSES_MS;

/** Partidos distintos a los que faltó en los últimos 90 días. */
export const absenceCount = (list: ReadonlyArray<Absence>, now: number): number =>
  new Set(list.filter((a) => !a.dismissed && a.matchStart >= now - ABSENCE_WINDOW_MS).map((a) => a.matchId)).size;
