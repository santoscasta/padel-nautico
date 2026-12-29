/** Lo que le pasa a un cruce: fechas, resultado y decisiones. */
import { winnerOf, type SetScore } from '../score';
import { addDays, dayLong, dayOf, instant, MINUTE, type Clock, type Day } from '../time';
import {
  fail, fixtureById, fixtureData, need, notice, patchFixture, playersOf, sideOfMember, step, chain,
} from './base';
import { resolve, settle } from './settle';
import type { CompetitionState, Ctx, DecisionOutcome, Fixture, Step } from './types';

const NOT_PLAYED_AFTER = 15 * MINUTE;
export const DECIDE_MS = 7 * 24 * 60 * MINUTE;
const EXTRA_DAYS = 7;

const TEXT_DATED = 'Este cruce ya tiene una fecha propuesta.';
const TEXT_NOT_MINE = 'Solo pueden hacerlo quienes juegan el cruce.';
export const TEXT_PLAYS = 'Juegas este cruce. Tiene que decidir otro administrador.';

/** Primer motivo por el que no puede proponer ese día, o null. */
export function dateError(s: CompetitionState, fixtureId: string, actor: string, day: Day): string | null {
  const f = fixtureById(s, fixtureId);
  if (s.competition.status !== 'en_juego') return 'La competición no está en juego.';
  if (!playersOf(s, f).includes(actor)) return TEXT_NOT_MINE;
  if (f.status === 'con_fecha') return TEXT_DATED;
  if (f.status !== 'sin_fecha') return 'Este cruce no admite fecha.';
  return day > f.deadline ? `Elige un día hasta el ${dayLong(f.deadline)}.` : null;
}

export function scheduleFixture(
  s: CompetitionState,
  fixtureId: string,
  date: Readonly<{ matchId: string; day: Day; time: Clock }>,
  actor: string,
  ctx: Ctx,
): Step {
  const error = dateError(s, fixtureId, actor, date.day);
  need(error === null, error ?? '');
  const f = fixtureById(s, fixtureId);
  const matchAt = instant(date.day, date.time);
  const state = patchFixture(s, f.id, {
    status: 'con_fecha', since: ctx.now, matchId: date.matchId, matchAt, reported: false,
    firstProposer: f.firstProposer ?? sideOfMember(s, f, actor),
  });
  return step(state, notice(state, 'fecha_propuesta', playersOf(state, f),
    { ...fixtureData(f), matchId: date.matchId, matchAt, by: actor }, actor));
}

/** El cruce con ese partido vivo. Si ya no lo está, no hay nada que hacer. */
const liveFixture = (s: CompetitionState, matchId: string): Fixture | null =>
  (s.competition.status === 'en_juego'
    ? s.fixtures.find((f) => f.status === 'con_fecha' && f.matchId === matchId) ?? null
    : null);

function onLive(s: CompetitionState, matchId: string, run: (f: Fixture) => Step): Step {
  const f = liveFixture(s, matchId);
  return f ? run(f) : step(s);
}

export function moveFixtureTime(s: CompetitionState, matchId: string, time: Clock, ctx: Ctx): Step {
  return onLive(s, matchId, (f) => step(patchFixture(s, f.id, {
    matchAt: instant(dayOf(f.matchAt ?? ctx.now), time), since: ctx.now,
  })));
}

/** «No puedo», una baja o llegar a la hora sin los cuatro. `by` es null si no lo provoca nadie. */
export function cancelDate(s: CompetitionState, matchId: string, by: string | null, ctx: Ctx): Step {
  return onLive(s, matchId, (f) => {
    const state = patchFixture(s, f.id, {
      status: 'sin_fecha', since: ctx.now, matchId: null, matchAt: null, reported: false,
    });
    const told = notice(state, 'fecha_descartada', playersOf(state, f),
      { ...fixtureData(f), matchId, matchAt: f.matchAt ?? ctx.now, by }, by);
    return chain(step(state, told, [matchId]), (next) => settle(next, ctx.now));
  });
}

export function reportResult(s: CompetitionState, matchId: string, ctx: Ctx): Step {
  return onLive(s, matchId, (f) => step(patchFixture(s, f.id, { reported: true, since: ctx.now })));
}

/** Pasa el cruce a «por decidir» y avisa a los administradores. */
export function toDecision(s: CompetitionState, f: Fixture, at: number, admins: ReadonlyArray<string>): Step {
  const decideBy = at + DECIDE_MS;
  const state = patchFixture(s, f.id, {
    status: 'por_decidir', since: at, matchId: null, matchAt: null, reported: false, decideBy,
  });
  const told = notice(state, 'por_decidir', admins, { ...fixtureData(f), decideBy });
  // Si una de las parejas ya se había retirado, `settle` lo resuelve sin esperar a nadie.
  return chain(step(state, told), (next) => settle(next, at));
}

/** El partido se cerró con resultado; los sets, vistos desde «home». */
export function closeFixture(s: CompetitionState, matchId: string, sets: ReadonlyArray<SetScore>, ctx: Ctx): Step {
  return onLive(s, matchId, (f) => {
    const side = winnerOf(sets);
    if (!side && s.competition.format === 'torneo') return toDecision(s, f, ctx.now, ctx.admins);
    const winner = side === null ? null : side === 'a' ? f.home : f.away;
    const state = patchFixture(s, f.id, {
      status: 'jugado', since: ctx.now, reported: false, result: { winner, sets, unplayed: false },
    });
    return settle(state, ctx.now);
  });
}

/** El partido acabó en «sin resultado». */
export function matchWithoutResult(s: CompetitionState, matchId: string, ctx: Ctx): Step {
  return onLive(s, matchId, (f) => toDecision(s, f, ctx.now, ctx.admins));
}

export function notPlayed(s: CompetitionState, fixtureId: string, actor: string, ctx: Ctx): Step {
  const f = fixtureById(s, fixtureId);
  need(playersOf(s, f).includes(actor), TEXT_NOT_MINE);
  need(s.competition.status === 'en_juego' && f.status === 'con_fecha', 'Este cruce no tiene ningún partido pendiente.');
  need(!f.reported, 'Ya hay un resultado apuntado.');
  need(ctx.now >= (f.matchAt ?? 0) + NOT_PLAYED_AFTER, 'Podrás decirlo 15 minutos después de la hora.');
  const matchId = f.matchId as string;
  return chain(step(s, [], [matchId]), (next) => toDecision(next, f, ctx.now, ctx.admins));
}

export type Decision =
  | Readonly<{ type: 'gana'; pairId: string }>
  | Readonly<{ type: 'mas_dias' }>
  | Readonly<{ type: 'sin_jugar' }>;

/** Da 7 días desde hoy, o desde el límite si aún no ha llegado. */
function extend(s: CompetitionState, f: Fixture, ctx: Ctx): Step {
  const today = dayOf(ctx.now);
  const deadline = addDays(f.deadline > today ? f.deadline : today, EXTRA_DAYS);
  const reopened = f.status === 'por_decidir' ? { status: 'sin_fecha' as const, since: ctx.now, decideBy: null } : {};
  return step(patchFixture(s, f.id, { ...reopened, deadline, extensions: f.extensions + 1 }));
}

/** Se lo cuenta a los cuatro, salvo a quien ya recibe con esto «Ya tienes rival» o «ha terminado». */
export function tellDecision(
  out: Step, fixtureId: string, news: Readonly<{ outcome: DecisionOutcome; winner: string | null }>, actor: string | null,
): Step {
  const f = fixtureById(out.state, fixtureId);
  const told = out.notices.flatMap((n) => (n.kind === 'rival_nuevo' || n.kind === 'competicion_terminada' ? n.to : []));
  const to = playersOf(out.state, f).filter((id) => !told.includes(id));
  const notices = notice(out.state, 'cruce_decidido', to, { ...fixtureData(f), ...news }, actor);
  return step(out.state, [...notices, ...out.notices], out.cancelMatches);
}

export function decideFixture(
  s: CompetitionState,
  fixtureId: string,
  decision: Decision,
  actor: string,
  ctx: Ctx,
): Step {
  const f = fixtureById(s, fixtureId);
  need(s.competition.status === 'en_juego', 'La competición no está en juego.');
  need(!playersOf(s, f).includes(actor), TEXT_PLAYS);
  if (decision.type === 'mas_dias') {
    need(['sin_fecha', 'con_fecha', 'por_decidir'].includes(f.status), 'Este cruce ya está decidido.');
    return tellDecision(extend(s, f, ctx), f.id, { outcome: 'mas_dias', winner: null }, actor);
  }
  need(f.status === 'por_decidir', 'Este cruce ya está decidido.');
  if (decision.type === 'sin_jugar' && s.competition.format === 'torneo') {
    return fail('En el torneo no se puede dejar sin jugar.');
  }
  const winner = decision.type === 'gana' ? decision.pairId : null;
  need(winner === null || winner === f.home || winner === f.away, 'Esa pareja no juega este cruce.');
  const out = chain(resolve(s, f, winner, ctx.now), (next) => settle(next, ctx.now));
  return tellDecision(out, f.id, { outcome: decision.type, winner }, actor);
}
