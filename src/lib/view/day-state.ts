/** Qué contar de un día en Partidos cuando la lista no basta. */
export type DayState = 'lista' | 'vacio' | 'no-encajan' | 'completos' | 'en-espera';
/** `wait`: si puede apuntarse a la lista de espera o ya está en ella. */
export type DayMatch = Readonly<{ full: boolean; wait: 'puede' | 'esta' | null }>;

/** `all`: todos los partidos del día que puede ver; `shown`: cuántos quedan con el filtro puesto. */
export function dayState(all: ReadonlyArray<DayMatch>, shown: number): DayState {
  if (shown > 0) return 'lista';
  if (all.length === 0) return 'vacio';
  if (all.some((m) => m.wait === 'esta')) return 'en-espera';
  return all.every((m) => m.full) && all.some((m) => m.wait === 'puede') ? 'completos' : 'no-encajan';
}

/** «1 partido, ninguno para ti» cuando los hay pero no encajan. */
export const spokenCount = (fitting: number, total: number): string =>
  (fitting === 0 && total > 0 ? `${countText(total)}, ninguno para ti` : countText(fitting).toLowerCase());

export const countText = (n: number): string => (n === 0 ? 'Sin partidos' : n === 1 ? '1 partido' : `${n} partidos`);
