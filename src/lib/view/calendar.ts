import { addDays, capital, monthOf, type Day } from '@/lib/domain/time';

export type MonthSpan = Readonly<{ key: string; name: string; from: number; length: number }>;
/** Con menos de tres columnas no cabe el nombre entero. */
const ROOM_FOR_NAME = 3;

/** Meses que cruza la tira, para rotularlos encima de sus días. */
export function monthSpans(days: ReadonlyArray<Day>): ReadonlyArray<MonthSpan> {
  const keys = [...new Set(days.map((d) => d.slice(0, 7)))];
  return keys.map((key) => {
    const own = days.filter((d) => d.startsWith(key));
    const name = capital(monthOf(own[0]));
    return { key, name: own.length < ROOM_FOR_NAME ? name.slice(0, 3) : name, from: days.indexOf(own[0]) + 1, length: own.length };
  });
}

/** «Hoy», «Mañana» o null. */
export const nearName = (day: Day, today: Day): string | null => (day === today ? 'Hoy' : day === addDays(today, 1) ? 'Mañana' : null);
