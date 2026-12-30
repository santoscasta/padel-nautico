import { isDay, type Day } from '@/lib/domain/time';

const HOME = '/app';
export const createHref = (day: Day | null): string => (day ? `/app/partidos/nuevo?dia=${day}` : '/app/partidos/nuevo');

/** Día que hay que recordar: en Partidos manda la dirección; en las demás pantallas se conserva el último. */
export function rememberDay(path: string, dia: string | null, last: Day | null): Day | null {
  if (path !== HOME) return last;
  return dia && isDay(dia) ? dia : null;
}

type Choice = Readonly<{ day: Day; busy: boolean; hours: ReadonlyArray<unknown> }>;
/** Día con el que se abre el formulario. Si el pedido ya no vale, lo dice en vez de cambiarlo en silencio. */
export function dayToCreate(days: ReadonlyArray<Choice>, wanted: unknown): Readonly<{ day: Day; gone: Day | null }> {
  const asked = typeof wanted === 'string' && isDay(wanted) ? wanted : null;
  if (days.some((d) => d.day === asked)) return { day: asked as Day, gone: null };
  const first = days.find((d) => !d.busy && d.hours.length > 0) ?? days[0];
  return { day: first.day, gone: asked };
}
