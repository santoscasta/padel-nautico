/** Órdenes sobre un partido. Cada una devuelve el resultado nuevo o lanza RuleError con el texto para el socio. */
import { closeSeats, holderReminder, notify, playerIds, when, type Ctx } from './advance';
import { dateDropped, isInFixture, isOwnSeat, TEXT_FIXTURE } from './fixture-match';
import type { LevelRange } from './level';
import {
  canBookCourt, COURTS, freeSeats, isFull, seatFits, seatGender, isPlayer, type Match, type MatchKind, type NoticeDraft, type Outcome, partnerSeat, type Seat, type Slot, slotAt, TEXT_FULL,
} from './match';
import { hopefulIds } from './notices';
import { need } from './rule';
import { ANNOUNCE_DELAY_MS, dropWaiter, heldUntil, offerSeats, restartTurns, seatsFor } from './waitlist';
import { bookingOpensAt, MIN_LEAD_MINUTES, MINUTE, momentText, startOf, type Clock } from './time';

export { RuleError } from './rule';
export * from './result-commands';

const only = (match: Match, notices: ReadonlyArray<NoticeDraft> = []): Outcome => ({ match, notices, levels: [] });
const others = (m: Match, id: string): ReadonlyArray<string> => playerIds(m).filter((p) => p !== id);

const TEXT_STARTED = 'Este partido ya no se puede cambiar.';
const TEXT_NOT_IN = 'Solo pueden hacerlo quienes juegan el partido.';
const TEXT_NOT_ORGANIZER = 'Solo puede hacerlo quien organiza el partido.';
export const TEXT_TOO_SOON = 'Esa hora ya ha pasado o empieza en menos de una hora.';

const scheduled = (m: Match, ctx: Ctx): void =>
  need(m.status === 'programado' && ctx.now < startOf(m), TEXT_STARTED);
const player = (m: Match, actor: string): void => need(isPlayer(m, actor), TEXT_NOT_IN);
const notFixture = (m: Match): void => need(m.fixture === null, TEXT_FIXTURE);
const ownSeat = (m: Match, actor: string, seat: Seat): void =>
  need(isOwnSeat(m, actor, seat), 'Tu plaza está al lado de tu pareja.');
const fitsSeat = (m: Match, actor: string, seat: Seat, ctx: Ctx): void =>
  need(seatFits(m.kind, seat, ctx.person(actor).gender), `Esa plaza es para ${seatGender(seat) === 'mujer' ? 'una mujer' : 'un hombre'}.`);
const organizer = (m: Match, actor: string): void => need(m.organizerId === actor, TEXT_NOT_ORGANIZER);

export const hasLead = (day: string, time: Clock, now: number): boolean =>
  startOf({ day, time }) - now >= MIN_LEAD_MINUTES * MINUTE;

export function join(m: Match, actor: string, seat: Seat, ctx: Ctx): Outcome {
  scheduled(m, ctx);
  need(!isPlayer(m, actor), 'Ya estás en este partido.');
  need(!isFull(m), TEXT_FULL);
  need(freeSeats(m).includes(seat), 'Esa plaza se acaba de ocupar. Elige otra.');
  ownSeat(m, actor, seat);
  fitsSeat(m, actor, seat, ctx);
  need(seatsFor(m, actor, ctx.person(actor).gender) > 0, 'La plaza está guardada para la lista de espera.');
  const match: Match = {
    ...m,
    players: [...m.players, { memberId: actor, seat, joinedAt: ctx.now }],
    waiting: m.waiting.filter((w) => w.memberId !== actor),
    missed: m.missed.filter((w) => w.memberId !== actor),
    invites: m.invites.map((i) => (i.memberId === actor ? { ...i, answer: 'si' } : i)),
    known: m.known.includes(actor) ? m.known : [...m.known, actor],
  };
  const text = isFull(match)
    ? `Ya sois cuatro para el ${when(m)}.`
    : `${ctx.person(actor).name} se une al partido del ${when(m)}.`;
  return only(match, notify(match, others(match, actor), isFull(match) ? 'completo' : 'se_une', text, isFull(match)));
}

export function moveSeat(m: Match, actor: string, seat: Seat, ctx: Ctx): Outcome {
  scheduled(m, ctx);
  player(m, actor);
  ownSeat(m, actor, seat);
  fitsSeat(m, actor, seat, ctx);
  need(freeSeats(m).includes(seat), 'Esa plaza se acaba de ocupar. Elige otra.');
  return only({ ...m, players: m.players.map((p) => (p.memberId === actor ? { ...p, seat } : p)) });
}

const oldest = (players: ReadonlyArray<Slot>): Slot =>
  players.reduce((first, p) => (p.joinedAt < first.joinedAt || (p.joinedAt === first.joinedAt && p.seat < first.seat) ? p : first));

function removePlayer(m: Match, gone: string, ctx: Ctx): Outcome {
  if (m.fixture) return only(dateDropped(m));
  const players = m.players.filter((p) => p.memberId !== gone);
  if (players.length === 0) {
    const empty: Match = { ...closeSeats(m), players, status: 'cancelado', reason: 'Se quedó sin jugadores.' };
    return only(empty, notify(empty, hopefulIds(m), 'cancelado', `Se ha cancelado el partido del ${when(m)}.`, true));
  }

  const organizerId = m.organizerId === gone ? oldest(players).memberId : m.organizerId;
  const wasHolder = m.court.state === 'reservada' && m.court.holderId === gone;
  const { match, notices: offered } = offerSeats({
    ...m,
    players,
    known: m.known.includes(gone) ? m.known : [...m.known, gone],
    organizerId,
    bookerId: m.bookerId === gone ? organizerId : m.bookerId,
    court: wasHolder ? { state: 'sin_reservar', number: null, holderId: null } : m.court,
  }, ctx.now);
  const name = ctx.person(gone).name;
  const text = wasHolder
    ? `${name} se ha dado de baja del ${when(m)} y la reserva estaba a su nombre. Confirmad qué pasa con la pista.`
    : `${name} se ha dado de baja del ${when(m)}. Queda una plaza libre.`;
  return only(match, [
    ...notify(match, playerIds(match), wasHolder ? 'baja_titular' : 'baja', text, true),
    ...(organizerId !== m.organizerId
      ? notify(match, [organizerId], 'organizas', `Ahora organizas tú el partido del ${when(m)}.`, false) : []),
    ...offered,
  ]);
}

export function leave(m: Match, actor: string, ctx: Ctx): Outcome {
  scheduled(m, ctx);
  // En un cruce, quien aún no ha contestado también puede decir que no a la fecha.
  if (!isInFixture(m, actor)) player(m, actor);
  return removePlayer(m, actor, ctx);
}

export function adminRemove(m: Match, target: string, reason: string, ctx: Ctx): Outcome {
  scheduled(m, ctx);
  need(isPlayer(m, target), 'Esa persona ya no está en el partido.');
  const out = removePlayer({ ...m, barred: [...m.barred, target] }, target, ctx);
  const told = notify(m, [target], 'quitado',
    `Un administrador te ha quitado del partido del ${when(m)}. Motivo: ${reason}`, true)
    .map((n) => ({ ...n, href: '/app' }));
  return { ...out, notices: [...told, ...out.notices] };
}

export function takeCharge(m: Match, actor: string, ctx: Ctx): Outcome {
  scheduled(m, ctx);
  player(m, actor);
  need(m.court.state !== 'reservada', 'La pista ya está reservada.');
  if (m.bookerId === actor) return only(m);
  const match: Match = { ...m, bookerId: actor };
  return only(match, notify(match, others(m, actor), 'encargado',
    `${ctx.person(actor).name} se encarga de reservar la pista del ${when(m)}.`, false));
}

function bookable(m: Match, actor: string, ctx: Ctx): void {
  scheduled(m, ctx);
  player(m, actor);
  need(canBookCourt(m, ctx.now), `La reserva se abre el ${momentText(bookingOpensAt(m.day))}.`);
}

export function setCourt(m: Match, actor: string, number: number, holderId: string, ctx: Ctx): Outcome {
  bookable(m, actor, ctx);
  need((COURTS as ReadonlyArray<number>).includes(number), 'Elige una pista de la 1 a la 4.');
  need(isPlayer(m, holderId), 'El titular tiene que ser uno de los jugadores.');
  const match: Match = { ...m, court: { state: 'reservada', number, holderId } };
  return only(match, notify(match, others(m, actor), 'pista',
    `Tenéis la pista ${number} para el ${when(m)}, a nombre de ${ctx.person(holderId).name}`, true));
}

export function noCourt(m: Match, actor: string, ctx: Ctx): Outcome {
  bookable(m, actor, ctx);
  need(m.court.state === 'sin_reservar', 'El estado de la pista ha cambiado. Míralo otra vez.');
  const match: Match = { ...m, court: { state: 'no_conseguida', number: null, holderId: null } };
  return only(match, notify(match, others(m, actor), 'sin_pista',
    `No hay pista para el ${when(m)}. El organizador puede cambiar la hora o cancelar.`, true));
}

export function clearCourt(m: Match, actor: string, ctx: Ctx): Outcome {
  bookable(m, actor, ctx);
  need(m.court.state === 'reservada', 'No hay ninguna pista apuntada.');
  const match: Match = { ...m, court: { state: 'sin_reservar', number: null, holderId: null } };
  return only(match, notify(match, others(m, actor), 'sin_pista', `El partido del ${when(m)} vuelve a estar sin pista.`, true));
}

export function changeTime(m: Match, actor: string, time: Clock, ctx: Ctx): Outcome {
  scheduled(m, ctx);
  organizer(m, actor);
  need(m.court.state !== 'reservada', 'Quita primero la pista apuntada.');
  need(time !== m.time, 'Elige una hora distinta.');
  need(hasLead(m.day, time, ctx.now), TEXT_TOO_SOON);
  const moved: Match = { ...m, time, court: { state: 'sin_reservar', number: null, holderId: null } };
  const { match, notices: offered } = restartTurns(moved, ctx.now);
  const text = `El partido del ${when(m).split(',')[0]} pasa de las ${m.time} a las ${time}.`;
  const again = offered.map((n) => n.to);
  return only(match, [
    ...notify(match, others(m, actor), 'hora', `${text} Si no te viene bien, date de baja.`, true),
    ...notify(match, hopefulIds(m).filter((id) => !again.includes(id)), 'hora', text, true),
    ...offered,
  ]);
}

/** Quien ya está dentro ocupa cualquier plaza, así que al abrirlo no puede pasar a mixto. */
export type SameKind = Exclude<MatchKind, 'mixto'>;

export function openToAll(m: Match, actor: string, range: LevelRange, kind: SameKind, ctx: Ctx): Outcome {
  scheduled(m, ctx);
  notFixture(m);
  organizer(m, actor);
  need(m.visibility === 'privado', 'El partido ya está abierto a todos.');
  need(!isFull(m), 'El partido ya está completo.');
  return only({ ...m, visibility: 'abierto', range, kind, announceAt: ctx.now + ANNOUNCE_DELAY_MS });
}

export function cancel(m: Match, actor: string, reason: string | null, asAdmin: boolean, ctx: Ctx): Outcome {
  scheduled(m, ctx);
  if (!asAdmin) organizer(m, actor);
  if (m.fixture) return only(dateDropped(m, reason));
  const match: Match = { ...closeSeats(m), status: 'cancelado', reason };
  const why = reason ? ` Motivo: ${reason}` : '';
  return only(match, notify(match, others(m, actor), 'cancelado',
    `Se ha cancelado el partido del ${when(m)}.${holderReminder(m, ctx)}${why}`, true).concat(
    notify(match, hopefulIds(m), 'cancelado', `Se ha cancelado el partido del ${when(m)}.`, true)));
}

/** Quien llama ya ha comprobado que puede esperar (`waitBlock`). */
export function wait(m: Match, actor: string, ctx: Ctx): Outcome {
  scheduled(m, ctx);
  notFixture(m);
  return only({
    ...m,
    waiting: [...m.waiting, { memberId: actor, since: ctx.now, until: null, ...(m.kind === 'mixto' && { gender: ctx.person(actor).gender }) }],
    missed: m.missed.filter((w) => w.memberId !== actor),
  });
}

/** Quien deja de poder jugar no espera ni tiene invitaciones por contestar. */
export function withdraw(m: Match, actor: string, ctx: Ctx): Outcome {
  const out = stopWaiting(m, actor, ctx);
  const invites = out.match.invites.filter((i) => i.memberId !== actor || i.answer !== null);
  return invites.length === out.match.invites.length ? out : { ...out, match: { ...out.match, invites } };
}

/** Sale de la lista, o dice que no a la plaza que se le ofrecía. */
export function stopWaiting(m: Match, actor: string, ctx: Ctx): Outcome {
  return { ...dropWaiter(m, actor, ctx.now), levels: [] };
}

export const MAX_INVITES = 8;
/** `muted`: quienes no quieren invitaciones de esa persona. Cuentan igual, para que no se note. */
export function invite(m: Match, actor: string, ids: ReadonlyArray<string>, muted: ReadonlyArray<string>, ctx: Ctx): Outcome {
  scheduled(m, ctx);
  notFixture(m);
  player(m, actor);
  need(!isFull(m), 'El partido ya está completo.');
  need(heldUntil(m) === null, 'La plaza está guardada para la lista de espera.');
  const fresh = [...new Set(ids)].filter((id) => !isPlayer(m, id) && !m.invites.some((i) => i.memberId === id && (!i.muted || i.by === actor)));
  need(fresh.length > 0, 'Esas personas ya están invitadas.');
  need(m.invites.length + fresh.length <= MAX_INVITES, `Puedes invitar a ${MAX_INVITES} personas por partido.`);
  const match: Match = {
    ...m,
    invites: [...m.invites, ...fresh.map((memberId) => ({ memberId, by: actor, at: ctx.now, answer: null, muted: muted.includes(memberId) }))],
  };
  return only(match, notify(match, fresh.filter((id) => !muted.includes(id)), 'invitacion',
    `${ctx.person(actor).name} te invita a un partido: ${when(m)}.`, true));
}

export function declineInvite(m: Match, actor: string, ctx: Ctx): Outcome {
  const mine = m.invites.find((i) => i.memberId === actor && !i.muted && i.answer === null);
  if (!mine) return only(m);
  const match: Match = { ...m, invites: m.invites.map((i) => (i === mine ? { ...i, answer: 'no' } : i)) };
  return only(match, notify(match, [mine.by], 'invitacion_no', `${ctx.person(actor).name} no puede jugar el ${when(m)}.`, false));
}

export function partnerOf(m: Match, seat: Seat): Slot | null {
  return slotAt(m, partnerSeat(seat));
}
