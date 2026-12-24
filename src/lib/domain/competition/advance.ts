/**
 * Plazos de la competición. `advanceCompetition` aplica, en orden, todo lo vencido hasta `ctx.now`,
 * cada cosa con su propia hora. Los recordatorios que llegan muy tarde se descartan.
 */
import { addDays, DAY_MS, HOUR, instant } from '../time';
import {
  endOf, fixtureData, notice, patchCompetition, patchFixture, playersOf, step, chain,
} from './base';
import { tellDecision, toDecision } from './fixtures';
import { resolve, settle } from './settle';
import type { CompetitionState, Ctx, Fixture, Step } from './types';
import { cancel } from './withdraw';

const REMINDER_GRACE = 25 * HOUR;
const REMINDER_DAYS = 5;
const PUBLISH_DAYS = 7;
/**
 * Red de seguridad si nunca llega el final del partido: es más de lo que puede tardar en cerrarse
 * (7 días para apuntar, 2 + 2 para responder y 14 de revisión).
 */
const MATCH_LIMIT_MS = 30 * DAY_MS;

type Due = Readonly<{ at: number; run: (ctx: Ctx) => Step }>;

function registrationDue(s: CompetitionState): ReadonlyArray<Due> {
  const c = s.competition;
  const closed: Due = {
    at: endOf(c.closesOn),
    run: (ctx) => {
      const state = patchCompetition(s, { closeNotified: true });
      const pairs = s.pairs.filter((p) => p.status === 'inscrita').length;
      return step(state, notice(state, 'inscripcion_cerrada', ctx.admins, { closesOn: c.closesOn, pairs }));
    },
  };
  const expired: Due = {
    at: endOf(addDays(c.closesOn, PUBLISH_DAYS)),
    run: () => cancel(s, 'Nadie publicó los cruces a tiempo.', null),
  };
  return c.closeNotified ? [expired] : [closed, expired];
}

function reminderDue(s: CompetitionState, f: Fixture): ReadonlyArray<Due> {
  if (f.remindedFor === f.deadline) return [];
  const at = instant(addDays(f.deadline, -REMINDER_DAYS), '10:00');
  return [{
    at,
    run: (ctx) => {
      const state = patchFixture(s, f.id, { remindedFor: f.deadline });
      const stale = ctx.now - at > REMINDER_GRACE;
      return step(state, stale ? [] : notice(state, 'cruce_sin_fecha', playersOf(state, f), fixtureData(f)));
    },
  }];
}

/** Sin decisión: en liga, 0 puntos; en torneo, pasa quien propuso fecha primero. */
function autoDecision(s: CompetitionState, f: Fixture, at: number): Step {
  const winner = s.competition.format === 'torneo' ? f.firstProposer : null;
  const out = chain(resolve(s, f, winner, at), (next) => settle(next, at));
  return tellDecision(out, f.id, { outcome: 'plazo', winner }, null);
}

function fixtureDue(s: CompetitionState, f: Fixture): ReadonlyArray<Due> {
  if (f.status === 'sin_fecha') {
    const at = Math.max(endOf(f.deadline), f.since);
    return [...reminderDue(s, f), { at, run: (ctx) => toDecision(s, f, at, ctx.admins) }];
  }
  if (f.status === 'con_fecha') {
    const at = (f.matchAt ?? f.since) + MATCH_LIMIT_MS;
    return [{
      at,
      run: (ctx) => chain(step(s, [], f.matchId ? [f.matchId] : []), (next) => toDecision(next, f, at, ctx.admins)),
    }];
  }
  if (f.status === 'por_decidir') {
    const at = f.decideBy ?? f.since;
    return [{ at, run: () => autoDecision(s, f, at) }];
  }
  return [];
}

function nextDue(s: CompetitionState): Due | null {
  const { status } = s.competition;
  const due = status === 'inscripcion' ? registrationDue(s)
    : status === 'en_juego' ? s.fixtures.flatMap((f) => fixtureDue(s, f))
      : [];
  return due.reduce<Due | null>((first, d) => (!first || d.at < first.at ? d : first), null);
}

/** Próximo instante en que la competición tendrá algo que hacer sola, o null. */
export const nextCompetitionAt = (s: CompetitionState): number | null => nextDue(s)?.at ?? null;

/** Devuelve null si no había nada vencido. */
export function advanceCompetition(start: CompetitionState, ctx: Ctx): Step | null {
  let out = step(start);
  for (let due = nextDue(out.state); due && due.at <= ctx.now; due = nextDue(out.state)) {
    const run = due.run;
    out = chain(out, () => run(ctx));
  }
  return out.state === start ? null : out;
}
