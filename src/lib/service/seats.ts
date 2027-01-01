/** Espera, invitaciones y repetir: todo lo que lleva gente a un partido. */
import { inviteFor, isLinked, joinBlock, waitBlock } from '@/lib/domain/access';
import * as cmd from '@/lib/domain/commands';
import { inRange, levelOf } from '@/lib/domain/level';
import { isPlayer, kindFits, type Match } from '@/lib/domain/match';
import { dayOf, instant } from '@/lib/domain/time';
import { seatsFor, waiterOf } from '@/lib/domain/waitlist';
import type { Member } from '@/lib/store/types';
import { NotFoundError, shortName, TEXT_NO_MATCH, type Deps } from './deps';
import { inTurn } from './in-turn';
import { asPlayer, busyOn, canSee, command, playable } from './matches';

const { RuleError } = cmd;
export const MAX_INVITES_PER_DAY = 20;

export async function waitForSeat(deps: Deps, actor: string, id: string, code: string | null): Promise<Match> {
  const me = await playable(deps, actor);
  return command(deps, id, actor, async (m, ctx) => {
    if (!canSee(m, { id: actor, seesAll: false }, code)) throw new NotFoundError(TEXT_NO_MATCH);
    const block = waitBlock(m, { id: actor, elo: me.elo, level: levelOf(me.elo), gender: me.gender }, {
      now: ctx.now, busyThatDay: await busyOn(deps, actor, m.day, m.id), hasLink: code === m.code,
    });
    if (block) throw new RuleError(block);
    return cmd.wait(m, actor, ctx);
  });
}

/** Sale de la lista o rechaza la plaza que se le ofrecía. */
export const stopWaiting = (deps: Deps, actor: string, id: string): Promise<Match> =>
  command(deps, id, actor, (m, ctx) => {
    if (!isLinked(m, actor)) throw new NotFoundError(TEXT_NO_MATCH);
    return cmd.stopWaiting(m, actor, ctx);
  });

/** Quien ya juega un día deja de esperar en los demás partidos de ese día. */
export async function stopWaitingThatDay(deps: Deps, actor: string, played: Match): Promise<void> {
  const others = (await deps.store.social.hopefulFor(actor))
    .filter((m) => m.day === played.day && m.id !== played.id && waiterOf(m, actor));
  for (const m of others) {
    // El partido ya está guardado: un fallo aquí no puede parecer que no se ha unido.
    await command(deps, m.id, actor, (now, ctx) => cmd.stopWaiting(now, actor, ctx))
      .catch((e: unknown) => console.error('[espera]', e));
  }
}

export const declineInvite = (deps: Deps, actor: string, id: string): Promise<Match> =>
  command(deps, id, actor, (m, ctx) => {
    if (!inviteFor(m, actor)) throw new NotFoundError(TEXT_NO_MATCH);
    return cmd.declineInvite(m, actor, ctx);
  });

export const fitsMatch = (m: Match, who: Member): boolean => m.visibility === 'privado'
  || (who.elo !== null && inRange(who.elo, m.range) && kindFits(m.kind, who.gender) && seatsFor(m, who.id, who.gender) > 0);

async function assertQuota(deps: Deps, actor: string, adding: number): Promise<void> {
  const today = instant(dayOf(deps.now()), '00:00');
  if ((await deps.store.social.invitesSince(actor, today)) + adding > MAX_INVITES_PER_DAY) {
    throw new RuleError(`Hoy ya has enviado ${MAX_INVITES_PER_DAY} invitaciones. Mañana podrás enviar más.`);
  }
}

const MAX_PARTNERS = 30;
export type Invitable = Readonly<{ companions: ReadonlyArray<Member>; partners: ReadonlyArray<Member> }>;

/** A quién puede invitar: sus compañeros guardados y las últimas personas con las que ha jugado. */
export async function invitablePeople({ store }: Deps, actor: string): Promise<Invitable> {
  const [saved, played] = await Promise.all([store.social.companions(actor), store.social.partners(actor, MAX_PARTNERS)]);
  const people = new Map((await store.getMembers([...new Set([...saved, ...played])])).map((p) => [p.id, p]));
  const active = (ids: ReadonlyArray<string>) => ids.flatMap((id) => people.get(id) ?? []).filter((p) => p.status === 'aprobado');
  return { companions: active(saved), partners: active(played.filter((id) => !saved.includes(id))) };
}
export async function invitableIds({ store }: Deps, actor: string): Promise<ReadonlyArray<string>> {
  return (await Promise.all([store.social.companions(actor), store.social.partners(actor, MAX_PARTNERS)])).flat();
}

/** Comprueba a quién se puede invitar y devuelve quiénes han silenciado a quien invita. */
export async function checkInvitees(
  deps: Deps, actor: string, m: Match, ids: ReadonlyArray<string>, allowed: ReadonlyArray<string>,
): Promise<ReadonlyArray<string>> {
  if (ids.some((id) => !allowed.includes(id))) throw new RuleError('Solo puedes invitar a tus compañeros o a gente con quien hayas jugado.');
  const people = await deps.store.getMembers(ids);
  if (people.length !== new Set(ids).size || people.some((p) => p.status !== 'aprobado')) {
    throw new RuleError('Una de esas personas ya no puede jugar.');
  }
  const misfit = people.find((p) => !fitsMatch(m, p));
  if (misfit) throw new RuleError(`${shortName(misfit)} no encaja con el nivel o el tipo del partido.`);
  await assertQuota(deps, actor, ids.length);
  return deps.store.social.mutedBy(actor, ids);
}

/** Comprueba que esa persona puede ser la pareja de quien se une, sin decir por qué no. Devuelve si le ha silenciado. */
export async function checkMate(deps: Deps, actor: string, m: Match, mateId: string): Promise<boolean> {
  const [allowed, mate, muted, busy] = await Promise.all([
    invitableIds(deps, actor), deps.store.getMember(mateId), deps.store.social.mutedBy(actor, [mateId]), busyOn(deps, mateId, m.day, m.id),
  ]);
  if (!mate || !allowed.includes(mateId)) throw new RuleError('Solo puedes unirte con tus compañeros o con gente con quien hayas jugado.');
  const who = { id: mate.id, elo: mate.elo, level: mate.elo === null ? null : levelOf(mate.elo), gender: mate.gender };
  const block = mate.status !== 'aprobado' || m.barred.includes(mateId)
    || joinBlock(m, who, { now: deps.now(), busyThatDay: busy, hasLink: m.visibility === 'privado' }) !== null;
  if (block) throw new RuleError(`No podemos guardarle plaza a ${shortName(mate)} en este partido. Únete sin pareja o elige a otra persona.`);
  await assertQuota(deps, actor, 1);
  return muted.length > 0;
}

export async function inviteCompanions(deps: Deps, actor: string, id: string, ids: ReadonlyArray<string>): Promise<Match> {
  const allowed = await invitableIds(deps, actor);
  return inTurn(`invitar:${actor}`, () => asPlayer(deps, id, actor, async (m, ctx) =>
    cmd.invite(m, actor, ids, await checkInvitees(deps, actor, m, ids, allowed), ctx)));
}

const REPEATABLE: ReadonlyArray<Match['status']> = ['por_resultado', 'propuesto', 'discutido', 'en_revision', 'cerrado', 'sin_resultado'];
export const canRepeat = (m: Match, actor: string): boolean => isPlayer(m, actor) && REPEATABLE.includes(m.status);

/** Los otros tres de un partido que se repite, si aún pueden jugar. */
export async function repeatInvitees(deps: Deps, actor: string, sourceId: string): Promise<ReadonlyArray<Member>> {
  const source = await deps.store.getMatch(sourceId);
  if (!source || !canRepeat(source, actor)) throw new NotFoundError(TEXT_NO_MATCH);
  const others = source.players.map((p) => p.memberId).filter((x) => x !== actor);
  return (await deps.store.getMembers(others)).filter((p) => p.status === 'aprobado');
}
