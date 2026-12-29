/** Órdenes sobre el resultado: apuntarlo, contestarlo y decidirlo. */
import { closeWith, notify, toReview, withoutResult, type Ctx } from './advance';
import { competitionScoreError } from './competition/standings';
import { keepsPairs } from './fixture-match';
import {
  awaiting, canSeal, inTeam, isPlayer, resultClosesAt, resultOpensAt,
  type Match, type NoticeDraft, type Outcome, type Proposal, type Teams,
} from './match';
import { fail, need } from './rule';
import { scoreError, scoreText, type SetScore } from './score';
import { clockOf, momentText } from './time';

const only = (match: Match, notices: ReadonlyArray<NoticeDraft>): Outcome => ({ match, notices, levels: [] });

function checkedProposal(m: Match, actor: string, teams: Teams, sets: ReadonlyArray<SetScore>, now: number): Proposal {
  const ids = [...teams.a, ...teams.b];
  need(new Set(ids).size === 4 && ids.every((id) => isPlayer(m, id)), 'Las parejas no son correctas.');
  need(keepsPairs(m, teams), 'Las parejas de un cruce no se pueden cambiar.');
  const error = m.fixture ? competitionScoreError(m.fixture.decisive ? 'torneo' : 'liga', sets) : scoreError(sets);
  if (error) fail(error);
  return { by: actor, at: now, teams, sets };
}

const scoreFor = (p: Proposal, id: string): string => scoreText(p.sets, inTeam(p.teams.b, id));

export function propose(m: Match, actor: string, teams: Teams, sets: ReadonlyArray<SetScore>, ctx: Ctx): Outcome {
  need(isPlayer(m, actor), 'Solo pueden hacerlo quienes juegan el partido.');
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
