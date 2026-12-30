/** Cómo está en un partido quien lo mira. No es cómo está el partido: eso lo dice su etiqueta. */
import { inviteFor, joinBlock } from '@/lib/domain/access';
import { isPlayer, type Joiner, type Match } from '@/lib/domain/match';
import { waiterOf } from '@/lib/domain/waitlist';

/** `plaza`: se la guardan. `libre`: puede entrar, como cualquiera. Todas las pantallas preguntan aquí. */
export type Standing = 'juegas' | 'plaza' | 'invitacion' | 'libre' | 'espera' | null;

export function standingOf(m: Match, who: Joiner, now: number, busyThatDay: boolean): Standing {
  if (isPlayer(m, who.id)) return 'juegas';
  const waiter = waiterOf(m, who.id);
  if (joinBlock(m, who, { now, busyThatDay, hasLink: false }) !== null) return waiter ? 'espera' : null;
  if (waiter?.until) return 'plaza';
  return !waiter && !m.fixture && inviteFor(m, who.id)?.answer === null ? 'invitacion' : 'libre';
}

/** Alguien espera su respuesta. */
export const mustAnswer = (s: Standing): boolean => s === 'plaza' || s === 'invitacion';
/** Sitio en la lista de espera, desde 1. */
export const placeOf = (m: Match, id: string): number | null => {
  const i = m.waiting.findIndex((w) => w.memberId === id);
  return i < 0 ? null : i + 1;
};
