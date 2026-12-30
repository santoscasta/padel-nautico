/** Hasta cuándo se puede contestar y de qué partido se habla: siempre en dos frases, porque no son el mismo día. */
import { addDays, clockOf, dayLong, dayOf, type Clock, type Day } from '@/lib/domain/time';

const theHour = (clock: Clock): string => `${clock.startsWith('01:') ? 'la' : 'las'} ${clock}`;

function before(until: number, now: number): string {
  const [day, today] = [dayOf(until), dayOf(now)];
  const hour = theHour(clockOf(until));
  if (day === today) return `hoy antes de ${hour}`;
  if (day === addDays(today, 1)) return `mañana antes de ${hour}`;
  return `antes del ${dayLong(day)} a ${hour}`;
}

/** «Responde hoy antes de las 14:08» */
export const answerBy = (until: number, now: number, verb = 'Responde'): string => `${verb} ${before(until, now)}`;
/** «Partido del martes 5 de enero · 19:30» */
export const matchLine = (m: Readonly<{ day: Day; time: Clock }>): string => `Partido del ${dayLong(m.day)}\u00a0·\u00a0${m.time}`;
