/** Frases compartidas por varias pantallas. */
import { formatLevel, isProvisional } from '@/lib/domain/level';
import { addDays, clockOf, dayOf } from '@/lib/domain/time';

const LIST = new Intl.ListFormat('es', { type: 'conjunction' });
/** «Ana P., Luis V. e Inés C.» */
export const joinNames = (names: ReadonlyArray<string>): string => LIST.format(names);

/** «las 18:30», «mañana a las 09:30». */
export const limitFrom = (ms: number, now: number): string =>
  (dayOf(ms) === addDays(dayOf(now), 1) ? `mañana a las ${clockOf(ms)}` : `las ${clockOf(ms)}`);

/** Aviso de que unirse o crear ese día saca de las listas de espera. */
export function leavesText(times: ReadonlyArray<string>): string | null {
  if (times.length === 0) return null;
  const list = joinNames(times.toSorted().map((t) => `las ${t}`));
  return `Saldrás de la lista de espera ${times.length === 1 ? 'del partido' : 'de los partidos'} de ${list}.`;
}

export const levelHint = ({ elo, rated }: Readonly<{ elo: number | null; rated: number }>): string | undefined =>
  (elo === null ? undefined : `Nivel ${isProvisional(rated) ? '≈' : ''}${formatLevel(elo)}`);
