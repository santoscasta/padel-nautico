/** Qué contar de un día en Partidos cuando la lista no basta. */
export type DayState = 'lista' | 'vacio' | 'no-encajan' | 'completos';
/** `canWait`: si puede apuntarse a la lista de espera. */
export type DayMatch = Readonly<{ full: boolean; canWait: boolean }>;

/** `all`: todos los partidos del día que puede ver; `shown`: cuántos quedan con el filtro puesto. */
export function dayState(all: ReadonlyArray<DayMatch>, shown: number): DayState {
  if (shown > 0) return 'lista';
  if (all.length === 0) return 'vacio';
  return all.every((m) => m.full) && all.some((m) => m.canWait) ? 'completos' : 'no-encajan';
}

export const countText = (n: number): string => (n === 0 ? 'Sin partidos' : n === 1 ? '1 partido' : `${n} partidos`);

/** «un partido para ti de 2» */
export function spokenCount(fitting: number, total: number): string {
  if (total === 0) return 'sin partidos';
  if (fitting === 0) return `ninguno para ti de ${total}`;
  const said = fitting === 1 ? 'un partido' : `${fitting} partidos`;
  return fitting === total ? said : `${said} para ti de ${total}`;
}

/** Qué tiene ese día quien mira. Si coincide más de una cosa, la que antes hay que saber. */
export type DayMark = 'plaza' | 'libre' | 'invitan' | 'fecha' | 'juegas' | 'espera';
export const MARKS: Readonly<Record<DayMark, Readonly<{ shown: string; spoken: string }>>> = {
  plaza: { shown: 'Plaza', spoken: 'tienes plaza, responde' },
  libre: { shown: 'Libre', spoken: 'hay una plaza libre' },
  invitan: { shown: 'Invitan', spoken: 'te invitan, responde' },
  fecha: { shown: 'Fecha', spoken: 'te proponen una fecha, sin confirmar' },
  juegas: { shown: 'Juegas', spoken: 'juegas' },
  espera: { shown: 'Espera', spoken: 'estás en lista de espera' },
};
const ORDER: ReadonlyArray<DayMark> = ['plaza', 'libre', 'invitan', 'fecha', 'juegas', 'espera'];
export const firstMark = (marks: ReadonlyArray<DayMark>): DayMark | null => ORDER.find((m) => marks.includes(m)) ?? null;
