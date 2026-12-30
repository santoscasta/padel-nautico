import { addDays, dayShort, type Day } from '@/lib/domain/time';

/** «Ver los 4 partidos del viernes 1». */
export function jumpText(name: string, count: number): string {
  const when = name.startsWith('el ') ? `d${name}` : `de ${name}`;
  return `${count === 1 ? 'Ver el partido' : `Ver los ${count} partidos`} ${when}`.replace(/ (?=\d+$)/, '\u00a0');
}

/** El primer día con partidos después del que se mira, con su nombre: «mañana» o «el sábado 2». */
export function nextDayWith(days: ReadonlyArray<Day>, from: Day, today: Day): Readonly<{ day: Day; name: string }> | null {
  const day = days.filter((d) => d > from).toSorted()[0];
  if (!day) return null;
  return { day, name: day === addDays(today, 1) ? 'mañana' : `el ${dayShort(day)}` };
}
