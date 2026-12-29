/**
 * Lista de espera. Una plaza libre se ofrece por turnos y queda guardada para quien lo tiene; si el partido está
 * al caer no hay turnos: se avisa a todos y entra quien llegue antes. El turno no corre en horas de silencio.
 */
import { freeSeats, seatFits, type Gender, type Match, type NoticeDraft, type Waiter } from './match';
import { isQuiet, quietEnd, turnLimit } from './notice-push';
import { hrefOf, notify, when } from './notices';
import { addDays, clockOf, DAY_MS, dayOf, HOUR, instant, MINUTE, startOf } from './time';

export const MAX_WAITING = 6;
export const ANNOUNCE_DELAY_MS = 10 * MINUTE;
const LONG_TURN = 2 * HOUR;
const SHORT_TURN = 30 * MINUTE;
const LAST_CALL = 3 * HOUR;
const NIGHT_CALL = 12 * HOUR;
const QUIET_FROM = '22:00';

type Change = Readonly<{ match: Match; notices: ReadonlyArray<NoticeDraft> }>;

export const waiterOf = (m: Match, id: string): Waiter | null => m.waiting.find((w) => w.memberId === id) ?? null;
const offers = (m: Match): ReadonlyArray<Waiter> => m.waiting.filter((w) => w.until !== null);
/** Plazas libres. En un mixto, con `gender`, solo las suyas. */
const free = (m: Match, gender?: Gender): number =>
  freeSeats(m).filter((s) => !gender || seatFits(m.kind, s, gender)).length;
/** Plazas en las que puede entrar esa persona: las que no están guardadas para otra. En un mixto hace falta su `gender`. */
export function seatsFor(m: Match, id: string | null, gender?: Gender): number {
  const own = m.kind === 'mixto' && id !== null ? gender ?? waiterOf(m, id)?.gender : undefined;
  return free(m, own) - offers(m).filter((w) => w.memberId !== id && (!own || w.gender === own)).length;
}
/** Hasta cuándo están guardadas todas las plazas libres, o null si alguna es para cualquiera. */
export const heldUntil = (m: Match): number | null =>
  free(m) > 0 && seatsFor(m, null) <= 0 ? Math.min(...offers(m).map((w) => w.until as number)) : null;

/** Por qué no hay plaza para esa persona aunque el partido no esté completo. */
export function heldText(m: Match, gender: Gender): string {
  if (free(m, gender) === 0) {
    const who = gender === 'mujer' ? ['un hombre', 'hombres'] : ['una mujer', 'mujeres'];
    return free(m) === 1 ? `La plaza libre es para ${who[0]}.` : `Las plazas libres son para ${who[1]}.`;
  }
  const until = Math.min(...offers(m).filter((w) => m.kind !== 'mixto' || w.gender === gender).map((w) => w.until as number));
  return `La plaza está guardada para la lista de espera hasta las ${clockOf(until)}.`;
}

/** A partir de qué momento deja de haber turnos: tres horas antes, o al empezar la noche anterior a un partido temprano. */
export function turnsEndAt(m: Match): number {
  const start = startOf(m);
  const eve = start - NIGHT_CALL;
  const sameDay = instant(dayOf(eve), QUIET_FROM);
  return Math.min(start - LAST_CALL, sameDay >= eve ? sameDay : instant(addDays(dayOf(eve), 1), QUIET_FROM));
}
/** Una plaza que queda libre de noche a menos de doce horas no espera turnos. */
const isLastCall = (m: Match, now: number): boolean =>
  now >= turnsEndAt(m) || (isQuiet(now) && startOf(m) - now < NIGHT_CALL);

/** Suma tiempo sin contar las horas de silencio. */
export function addAwake(from: number, ms: number): number {
  const begin = quietEnd(from);
  const night = instant(dayOf(begin), QUIET_FROM);
  if (begin + ms <= night) return begin + ms;
  return addAwake(instant(addDays(dayOf(begin), 1), '08:00'), ms - (night - begin));
}

const offerText = (m: Match, until: number): string => `Hay una plaza para ti el ${when(m)}. Contesta antes ${turnLimit(until)}.`;

function callEveryone(m: Match): Change {
  const match: Match = { ...m, waiting: m.waiting.map((w) => ({ ...w, until: null })) };
  return {
    match,
    notices: notify(match, match.waiting.filter((w) => free(m, w.gender) > 0).map((w) => w.memberId), 'plaza_libre', `Hay una plaza libre el ${when(m)}. Entra quien llegue antes.`, true),
  };
}

/** Reparte las plazas libres. Se llama cada vez que queda una, o cuando un turno se pierde. */
export function offerSeats(m: Match, now: number): Change {
  if (m.status !== 'programado' || now >= startOf(m) || free(m) === 0) return { match: m, notices: [] };
  const announced: Match = { ...m, announceAt: m.fixture ? null : now + ANNOUNCE_DELAY_MS };
  if (m.waiting.length === 0) return { match: announced, notices: [] };
  if (isLastCall(m, now)) return callEveryone(announced);
  const until = addAwake(now, startOf(m) - now >= DAY_MS ? LONG_TURN : SHORT_TURN);
  // Por orden de llegada, a cada uno solo si queda una plaza que le valga.
  const waiting = m.waiting.reduce<ReadonlyArray<Waiter>>((list, w) => (
    w.until === null && seatsFor({ ...m, waiting: list }, w.memberId) > 0 ? list.map((x) => (x === w ? { ...w, until } : x)) : list
  ), m.waiting);
  const next = m.waiting.filter((w, i) => w !== waiting[i]).map((w) => w.memberId);
  const offered: Match = { ...m, waiting };
  // Si la lista no cubre todas las plazas, la que sobra es para cualquiera.
  const match: Match = seatsFor(offered, null) > 0 ? { ...offered, announceAt: announced.announceAt } : offered;
  return { match, notices: notify(match, next, 'turno', offerText(m, until), true) };
}

/** Saca de la lista a quien ha perdido el turno y pasa al siguiente. */
export function expireOffers(m: Match, now: number): Change {
  const lost = offers(m).filter((w) => (w.until as number) <= now);
  const left: Match = {
    ...m,
    waiting: m.waiting.filter((w) => !lost.includes(w)),
    missed: [...m.missed, ...lost.map((w) => ({ memberId: w.memberId, until: w.until as number }))],
  };
  const told = lost.map((w): NoticeDraft => ({
    to: w.memberId, kind: 'turno_perdido', mail: false, href: hrefOf(m), push: null,
    text: `Tu turno para el ${when(m)} terminó a las ${clockOf(w.until as number)}.`,
  }));
  const next = offerSeats(left, now);
  return { match: next.match, notices: [...told, ...next.notices] };
}

/** El partido se acerca con turnos abiertos: dejan de valer y se avisa a todos. */
export const endTurns = (m: Match): Change => callEveryone({ ...m, announceAt: m.announceAt ?? null });

export function dropWaiter(m: Match, id: string, now: number): Change {
  const waiter = waiterOf(m, id);
  if (!waiter) return { match: m, notices: [] };
  const match: Match = { ...m, waiting: m.waiting.filter((w) => w.memberId !== id) };
  return waiter.until === null ? { match, notices: [] } : offerSeats(match, now);
}

/** Tras cambiar la hora, los turnos abiertos vuelven a empezar. */
export function restartTurns(m: Match, now: number): Change {
  return offerSeats({ ...m, waiting: m.waiting.map((w) => ({ ...w, until: null })) }, now);
}

export type WaitSteps = Readonly<{ expireAt: number | null; lastCallAt: number | null }>;
/** Cuándo vence el próximo turno y cuándo dejan de valer todos. */
export function waitSteps(m: Match): WaitSteps {
  const open = offers(m);
  if (open.length === 0) return { expireAt: null, lastCallAt: null };
  return { expireAt: Math.min(...open.map((w) => w.until as number)), lastCallAt: turnsEndAt(m) };
}
