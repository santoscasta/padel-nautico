/** Inscripción por parejas: proponer a un compañero, pasar un enlace, aceptar y retirarse. */
import { randomBytes, randomUUID } from 'node:crypto';
import { step } from '@/lib/domain/competition/base';
import { acceptPair as accept, invitePartner, joinByLink as joinLink, proposePair as propose, rejectPair } from '@/lib/domain/competition/register';
import type { CompetitionState, Pair } from '@/lib/domain/competition/types';
import { withdrawPair } from '@/lib/domain/competition/withdraw';
import { inRange, levelOf } from '@/lib/domain/level';
import { kindFits, type Joiner } from '@/lib/domain/match';
import { RuleError } from '@/lib/domain/rule';
import type { Member } from '@/lib/store/types';
import { update } from './competitions';
import type { Deps } from './deps';

const TEXT_GONE = 'Esta propuesta ya no está disponible.';
const LINK_BYTES = 12;

const asJoiner = (m: Member): Joiner =>
  ({ id: m.id, elo: m.elo, level: m.elo === null ? null : levelOf(m.elo), gender: m.gender });

async function joiner(deps: Deps, id: string, text: string): Promise<Joiner> {
  const member = await deps.store.getMember(id);
  if (member?.status !== 'aprobado') throw new RuleError(text);
  return asJoiner(member);
}
const myself = (deps: Deps, id: string): Promise<Joiner> => joiner(deps, id, 'Tu cuenta no puede inscribirse ahora.');

const committedIds = (s: CompetitionState): ReadonlySet<string | null> =>
  new Set(s.pairs.flatMap((p) => (p.status === 'inscrita' || p.status === 'reserva' ? p.players : p.status === 'propuesta' ? [p.proposedBy] : [])));

/** Compañeros guardados que pueden jugar contigo en esta competición. */
export async function suitablePartners(deps: Deps, actor: string, s: CompetitionState): Promise<ReadonlyArray<Member>> {
  const taken = committedIds(s);
  const { range, kind } = s.competition;
  return (await deps.store.getMembers(await deps.store.social.companions(actor))).filter((m) =>
    m.status === 'aprobado' && m.elo !== null && !taken.has(m.id) && inRange(m.elo, range) && kindFits(kind, m.gender));
}

export async function proposePair(deps: Deps, actor: string, competitionId: string, partnerId: string): Promise<CompetitionState> {
  if (!(await deps.store.social.companions(actor)).includes(partnerId)) {
    throw new RuleError('Elige a uno de tus compañeros o envía un enlace.');
  }
  const [me, partner, muted] = await Promise.all([
    myself(deps, actor), joiner(deps, partnerId, 'Esa persona ya no puede jugar.'), deps.store.social.mutedBy(actor, [partnerId]),
  ]);
  if (partner.elo === null) throw new RuleError('Esa persona todavía no tiene nivel.');
  return update(deps, competitionId, (s, ctx) => {
    const out = propose(s, { pairId: randomUUID(), me, partner }, ctx);
    // Quien ha silenciado a esta persona no recibe el aviso, y a quien propone no se le dice.
    return muted.length > 0 ? step(out.state, []) : out;
  });
}

/** Propuesta abierta: vale para la primera persona que la acepte con el enlace. */
export async function inviteByLink(deps: Deps, actor: string, competitionId: string): Promise<CompetitionState> {
  const me = await myself(deps, actor);
  return update(deps, competitionId, (s, ctx) =>
    invitePartner(s, { pairId: randomUUID(), me, code: randomBytes(LINK_BYTES).toString('base64url') }, ctx));
}

const openPair = (s: CompetitionState, fits: (p: Pair) => boolean): Pair | null =>
  s.pairs.find((p) => p.status === 'propuesta' && fits(p)) ?? null;

export async function acceptPair(deps: Deps, actor: string, competitionId: string, pairId: string): Promise<CompetitionState> {
  const me = await myself(deps, actor);
  return update(deps, competitionId, async (s, ctx) => {
    const pair = openPair(s, (p) => p.id === pairId && p.players[1] === actor);
    if (!pair) throw new RuleError(TEXT_GONE);
    return accept(s, pairId, me, await joiner(deps, pair.proposedBy, TEXT_GONE), ctx);
  });
}

export const pairByCode = (s: CompetitionState, code: string): Pair | null =>
  openPair(s, (p) => p.inviteCode !== null && p.inviteCode === code);

export async function joinByLink(deps: Deps, actor: string, competitionId: string, code: string): Promise<CompetitionState> {
  const me = await myself(deps, actor);
  return update(deps, competitionId, async (s, ctx) => {
    const by = pairByCode(s, code)?.proposedBy;
    if (by === actor) throw new RuleError('Este enlace es para tu pareja. Envíaselo.');
    return joinLink(s, code, me, by ? await joiner(deps, by, TEXT_GONE) : me, ctx);
  });
}

export const declinePair = (deps: Deps, actor: string, competitionId: string, pairId: string): Promise<CompetitionState> =>
  update(deps, competitionId, (s, ctx) => rejectPair(s, pairId, actor, ctx), { actor });

/** Retira la pareja entera. Vale para cualquiera de los dos y para un administrador. */
export const withdraw = (deps: Deps, actor: string, competitionId: string, pairId: string): Promise<CompetitionState> =>
  update(deps, competitionId, (s, ctx) => withdrawPair(s, pairId, actor, ctx), { actor, reason: 'Una pareja se ha retirado.' });
