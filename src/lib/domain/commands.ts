/** Órdenes sobre un partido. Cada una devuelve el resultado nuevo o lanza RuleError con el texto para el socio. */
import {
  closeSeats, closeWith, holderReminder, notify, playerIds, toReview, when, withoutResult, type Ctx,
} from './advance';
import type { LevelRange } from './level';
import {
  awaiting, canBookCourt, canSeal, COURTS, freeSeats, inTeam, isFull, isPlayer, type Match, type MatchKind, type NoticeDraft, type Outcome, partnerSeat, type Proposal, resultClosesAt, resultOpensAt, type Seat, type Slot, slotAt, type Teams, TEXT_FULL,
} from './match';
import { hopefulIds } from './notices';
import { scoreError, scoreText, type SetScore } from './score';
import { ANNOUNCE_DELAY_MS, dropWaiter, offerSeats, restartTurns, seatsFor } from './waitlist';
import { bookingOpensAt, clockOf, MIN_LEAD_MINUTES, MINUTE, momentText, startOf, type Clock } from './time';

export class RuleError extends Error {}

const fail = (text: string): never => { throw new RuleError(text); };
const need = (ok: boolean, text: string): void => { if (!ok) fail(text); };

const only = (match: Match, notices: ReadonlyArray<NoticeDraft> = []): Outcome => ({ match, notices, levels: [] });
const others = (m: Match, id: string): ReadonlyArray<string> => playerIds(m).filter((p) => p !== id);

const TEXT_STARTED = 'Este partido ya no se puede cambiar.';
const TEXT_NOT_IN = 'Solo pueden hacerlo quienes juegan el partido.';
const TEXT_NOT_ORGANIZER = 'Solo puede hacerlo quien organiza el partido.';
export const TEXT_TOO_SOON = 'Esa hora ya ha pasado o empieza en menos de una hora.';

const scheduled = (m: Match, ctx: Ctx): void =>
  need(m.status === 'programado' && ctx.now < startOf(m), TEXT_STARTED);
const player = (m: Match, actor: string): void => need(isPlayer(m, actor), TEXT_NOT_IN);
const organizer = (m: Match, actor: string): void => need(m.organizerId === actor, TEXT_NOT_ORGANIZER);

export const hasLead = (day: string, time: Clock, now: number): boolean =>
  startOf({ day, time }) - now >= MIN_LEAD_MINUTES * MINUTE;

export function join(m: Match, actor: string, seat: Seat, ctx: Ctx): Outcome {
  scheduled(m, ctx);
  need(!isPlayer(m, actor), 'Ya estás en este partido.');
  need(!isFull(m), TEXT_FULL);
  need(freeSeats(m).includes(seat), 'Esa plaza se acaba de ocupar. Elige otra.');
  need(seatsFor(m, actor) > 0, 'La plaza está guardada para la lista de espera.');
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
  need(freeSeats(m).includes(seat), 'Esa plaza se acaba de ocupar. Elige otra.');
  return only({ ...m, players: m.players.map((p) => (p.memberId === actor ? { ...p, seat } : p)) });
}

const oldest = (players: ReadonlyArray<Slot>): Slot =>
  players.reduce((first, p) => (p.joinedAt < first.joinedAt || (p.joinedAt === first.joinedAt && p.seat < first.seat) ? p : first));

function removePlayer(m: Match, gone: string, ctx: Ctx): Outcome {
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
  player(m, actor);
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

export function openToAll(m: Match, actor: string, range: LevelRange, kind: MatchKind, ctx: Ctx): Outcome {
  scheduled(m, ctx);
  organizer(m, actor);
  need(m.visibility === 'privado', 'El partido ya está abierto a todos.');
  need(!isFull(m), 'El partido ya está completo.');
  return only({ ...m, visibility: 'abierto', range, kind, announceAt: ctx.now + ANNOUNCE_DELAY_MS });
}

export function cancel(m: Match, actor: string, reason: string | null, asAdmin: boolean, ctx: Ctx): Outcome {
  scheduled(m, ctx);
  if (!asAdmin) organizer(m, actor);
  const match: Match = { ...closeSeats(m), status: 'cancelado', reason };
  const why = reason ? ` Motivo: ${reason}` : '';
  return only(match, notify(match, others(m, actor), 'cancelado',
    `Se ha cancelado el partido del ${when(m)}.${holderReminder(m, ctx)}${why}`, true).concat(
    notify(match, hopefulIds(m), 'cancelado', `Se ha cancelado el partido del ${when(m)}.`, true)));
}

/** Quien llama ya ha comprobado que puede esperar (`waitBlock`). */
export function wait(m: Match, actor: string, ctx: Ctx): Outcome {
  scheduled(m, ctx);
  return only({
    ...m,
    waiting: [...m.waiting, { memberId: actor, since: ctx.now, until: null }],
    missed: m.missed.filter((w) => w.memberId !== actor),
  });
}

/** Sale de la lista, o dice que no a la plaza que se le ofrecía. */
export function stopWaiting(m: Match, actor: string, ctx: Ctx): Outcome {
  return { ...dropWaiter(m, actor, ctx.now), levels: [] };
}

export const MAX_INVITES = 8;
/** `muted`: quienes no quieren invitaciones de esa persona. Cuentan igual, para que no se note. */
export function invite(m: Match, actor: string, ids: ReadonlyArray<string>, muted: ReadonlyArray<string>, ctx: Ctx): Outcome {
  scheduled(m, ctx);
  player(m, actor);
  need(!isFull(m), 'El partido ya está completo.');
  const fresh = [...new Set(ids)].filter((id) => !isPlayer(m, id) && !m.invites.some((i) => i.memberId === id));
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

function checkedProposal(m: Match, actor: string, teams: Teams, sets: ReadonlyArray<SetScore>, now: number): Proposal {
  const ids = [...teams.a, ...teams.b];
  need(new Set(ids).size === 4 && ids.every((id) => isPlayer(m, id)), 'Las parejas no son correctas.');
  const error = scoreError(sets);
  if (error) fail(error);
  return { by: actor, at: now, teams, sets };
}

const scoreFor = (p: Proposal, id: string): string => scoreText(p.sets, inTeam(p.teams.b, id));

export function propose(m: Match, actor: string, teams: Teams, sets: ReadonlyArray<SetScore>, ctx: Ctx): Outcome {
  player(m, actor);
  need(m.status !== 'propuesto' && m.status !== 'discutido', 'Otro jugador ya ha apuntado el resultado.');
  need(m.status !== 'sin_resultado', `El plazo para apuntar el resultado terminó el ${momentText(resultClosesAt(m))}.`);
  need(m.status === 'por_resultado', 'Este partido no admite resultado.');
  need(ctx.now >= resultOpensAt(m), `Podrás apuntar el resultado a partir de las ${clockOf(resultOpensAt(m))}.`);
  const proposal = checkedProposal(m, actor, teams, sets, ctx.now);
  const match: Match = { ...m, status: 'propuesto', proposal };
  const wait = awaiting(match);
  const by = momentText(wait?.until ?? 0);
  return only(match, (wait?.ids ?? []).flatMap((id) => notify(match, [id], 'confirmar',
    `${ctx.person(actor).name} ha apuntado ${scoreFor(proposal, id)}${canSeal(match, id)
      ? `. Confírmalo antes del ${by}.` : ` con otras parejas. Si no es correcto, dilo antes del ${by}.`}`, true)));
}

function answering(m: Match, actor: string): void {
  need(awaiting(m)?.ids.includes(actor) ?? false, 'Ahora no te toca responder a este resultado.');
}

function sealing(m: Match, actor: string): void {
  need(canSeal(m, actor), 'Las parejas han cambiado. Tiene que confirmarlo la otra persona que jugó contra quien lo apuntó.');
}

export function confirm(m: Match, actor: string, ctx: Ctx): Outcome {
  need(m.status === 'propuesto', 'Este resultado ya tiene respuesta.');
  answering(m, actor);
  sealing(m, actor);
  return closeWith(m, m.proposal as Proposal, ctx);
}

export function counterPropose(m: Match, actor: string, teams: Teams, sets: ReadonlyArray<SetScore>, ctx: Ctx): Outcome {
  need(m.status === 'propuesto', 'Este resultado ya tiene respuesta.');
  answering(m, actor);
  const counter = checkedProposal(m, actor, teams, sets, ctx.now);
  const match: Match = { ...m, status: 'discutido', counter };
  const wait = awaiting(match);
  const by = momentText(wait?.until ?? 0);
  return only(match, (wait?.ids ?? []).flatMap((id) => notify(match, [id], 'discutido',
    `La otra pareja apunta otro resultado: ${scoreFor(counter, id)}. ${canSeal(match, id)
      ? `Acéptalo o recházalo antes del ${by}.` : `Las parejas han cambiado. Si no estás de acuerdo, dilo antes del ${by}.`}`, true)));
}

export function acceptCounter(m: Match, actor: string, ctx: Ctx): Outcome {
  need(m.status === 'discutido', 'Este resultado ya tiene respuesta.');
  answering(m, actor);
  sealing(m, actor);
  return closeWith(m, m.counter as Proposal, ctx);
}

export function rejectCounter(m: Match, actor: string, ctx: Ctx): Outcome {
  need(m.status === 'discutido', 'Este resultado ya tiene respuesta.');
  answering(m, actor);
  return toReview(m, ctx.now, ctx);
}

export type Verdict = 'primera' | 'segunda' | 'anular';

export function decide(m: Match, admin: string, verdict: Verdict, ctx: Ctx): Outcome {
  need(m.status === 'en_revision', 'Este resultado ya está decidido.');
  need(!isPlayer(m, admin), 'Has jugado este partido. Tiene que decidir otro administrador.');
  if (verdict === 'anular') return withoutResult(m);
  return closeWith(m, (verdict === 'primera' ? m.proposal : m.counter) as Proposal, ctx);
}

/** Al borrar una cuenta, sus partidos ya empezados y sin cerrar se quedan sin resultado. */
export function abandon(m: Match): Outcome {
  return withoutResult(m);
}

export function partnerOf(m: Match, seat: Seat): Slot | null {
  return slotAt(m, partnerSeat(seat));
}
