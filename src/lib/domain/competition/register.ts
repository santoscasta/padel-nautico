/** Inscripción por parejas: proponer, enlace, aceptar y rechazar. */
import { formatTenths, inRange } from '../level';
import { TEXT_NO_LEVEL, type Joiner, kindFits } from '../match';
import { dayLong } from '../time';
import { endOf, fail, need, notice, patchPair, step } from './base';
import type { CompetitionState, Ctx, Pair, Step } from './types';

const TEXT_MINE = 'Ya estás en otra pareja de esta competición.';
const TEXT_THEIRS = 'Esa persona ya está en otra pareja.';
const TEXT_GONE = 'Esta propuesta ya no está disponible.';

function open(s: CompetitionState, ctx: Ctx): void {
  const c = s.competition;
  need(c.status !== 'cancelada', 'La competición se ha cancelado.');
  need(c.status === 'inscripcion' && ctx.now < endOf(c.closesOn), `La inscripción se cerró el ${dayLong(c.closesOn)}.`);
}

/** Inscrita, en reserva o con una propuesta hecha por esa persona. */
const committed = (s: CompetitionState, id: string): boolean =>
  s.pairs.some((p) => (p.status === 'inscrita' || p.status === 'reserva'
    ? p.players.includes(id)
    : p.status === 'propuesta' && p.proposedBy === id));

function fits(s: CompetitionState, who: Joiner): void {
  const { range, kind } = s.competition;
  if (who.elo === null) fail(TEXT_NO_LEVEL);
  need(kindFits(kind, who.gender), `Es una competición ${kind === 'femenino' ? 'femenina' : 'masculina'}.`);
  need(inRange(who.elo as number, range),
    `Vuestro nivel tiene que estar entre ${formatTenths(range.min)} y ${formatTenths(range.max)}.`);
}

/** De la otra persona no se dice si es por nivel o por género. */
function partnerFits(s: CompetitionState, who: Joiner): void {
  const { range, kind } = s.competition;
  need(who.elo !== null && kindFits(kind, who.gender) && inRange(who.elo, range), 'Esa persona no puede jugar esta competición.');
}

function newPair(id: string, by: string, partner: string | null, inviteCode: string | null, now: number): Pair {
  return {
    id, players: [by, partner], status: 'propuesta', inviteCode, proposedBy: by, createdAt: now,
    acceptedAt: null, seed: null, group: null, retiredAt: null, annulled: false,
  };
}

function proposer(s: CompetitionState, pairId: string, me: Joiner, ctx: Ctx): void {
  open(s, ctx);
  need(!s.pairs.some((p) => p.id === pairId), 'Esa pareja ya existe.');
  need(!committed(s, me.id), TEXT_MINE);
  fits(s, me);
}

export function proposePair(
  s: CompetitionState,
  { pairId, me, partner }: Readonly<{ pairId: string; me: Joiner; partner: Joiner }>,
  ctx: Ctx,
): Step {
  proposer(s, pairId, me, ctx);
  need(me.id !== partner.id, 'Elige a otra persona como pareja.');
  need(!committed(s, partner.id), TEXT_THEIRS);
  partnerFits(s, partner);
  const state = { ...s, pairs: [...s.pairs, newPair(pairId, me.id, partner.id, null, ctx.now)] };
  return step(state, notice(state, 'pareja_propuesta', [partner.id], { pairId, by: me.id }));
}

export function invitePartner(
  s: CompetitionState,
  { pairId, me, code }: Readonly<{ pairId: string; me: Joiner; code: string }>,
  ctx: Ctx,
): Step {
  proposer(s, pairId, me, ctx);
  return step({ ...s, pairs: [...s.pairs, newPair(pairId, me.id, null, code, ctx.now)] });
}

/** Cierra la pareja: inscrita o en reserva, y caduca las demás propuestas de los dos. */
function seal(s: CompetitionState, pair: Pair, me: Joiner, other: Joiner, ctx: Ctx): Step {
  need(other.id === pair.proposedBy && me.id !== other.id, TEXT_GONE);
  need(!committed(s, me.id), TEXT_MINE);
  need(!committed({ ...s, pairs: s.pairs.filter((p) => p.id !== pair.id) }, other.id), TEXT_THEIRS);
  fits(s, me);
  partnerFits(s, other);
  const taken = s.pairs.filter((p) => p.status === 'inscrita').length;
  const reserve = taken >= s.competition.maxPairs;
  const members = [me.id, other.id];
  const state: CompetitionState = {
    ...s,
    pairs: s.pairs.map((p): Pair => {
      if (p.id === pair.id) {
        return {
          ...p, players: [other.id, me.id], status: reserve ? 'reserva' : 'inscrita',
          inviteCode: null, acceptedAt: ctx.now,
        };
      }
      const clash = p.status === 'propuesta' && p.players.some((id) => id !== null && members.includes(id));
      return clash ? { ...p, status: 'retirada', inviteCode: null, retiredAt: ctx.now } : p;
    }),
  };
  return step(state, notice(state, 'pareja_aceptada', [other.id], { pairId: pair.id, by: me.id, reserve }));
}

export function acceptPair(s: CompetitionState, pairId: string, me: Joiner, other: Joiner, ctx: Ctx): Step {
  open(s, ctx);
  const pair = s.pairs.find((p) => p.id === pairId && p.status === 'propuesta' && p.players[1] === me.id);
  return pair ? seal(s, pair, me, other, ctx) : fail(TEXT_GONE);
}

export function joinByLink(s: CompetitionState, code: string, me: Joiner, other: Joiner, ctx: Ctx): Step {
  open(s, ctx);
  const pair = s.pairs.find((p) => p.status === 'propuesta' && p.inviteCode === code);
  return pair ? seal(s, pair, me, other, ctx) : fail('Este enlace ya no sirve.');
}

export function rejectPair(s: CompetitionState, pairId: string, actor: string, ctx: Ctx): Step {
  const pair = s.pairs.find((p) => p.id === pairId && p.status === 'propuesta' && p.players[1] === actor);
  if (!pair) return fail(TEXT_GONE);
  const state = patchPair(s, pairId, { status: 'retirada', retiredAt: ctx.now });
  return step(state, notice(state, 'pareja_rechazada', [pair.proposedBy], { pairId, by: actor }));
}
