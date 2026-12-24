/** Lo que hace un administrador con torneos y liga. Quien llama comprueba antes que `admin` administra. */
import { randomUUID } from 'node:crypto';
import { createCompetition as create, extendRegistration, type CompetitionInput } from '@/lib/domain/competition/create';
import { decideFixture, type Decision } from '@/lib/domain/competition/fixtures';
import { previewDraw, publishDraw } from '@/lib/domain/competition/publish';
import type { CompetitionState, Elos } from '@/lib/domain/competition/types';
import { cancelCompetition } from '@/lib/domain/competition/withdraw';
import type { Day } from '@/lib/domain/time';
import { contextOf, update } from './competitions';
import type { Deps } from './deps';
import { parseReason } from './members';

export async function createCompetition(deps: Deps, admin: string, input: Omit<CompetitionInput, 'id'>): Promise<CompetitionState> {
  const state = create({ ...input, id: randomUUID() }, admin, await contextOf(deps));
  await deps.store.competitions.save({ state, expected: null, notices: [] });
  return state;
}

export const extend = (deps: Deps, id: string, closesOn: Day): Promise<CompetitionState> =>
  update(deps, id, (s, ctx) => extendRegistration(s, closesOn, ctx));

async function elosOf(deps: Deps, s: CompetitionState): Promise<Elos> {
  const ids = s.pairs.flatMap((p) => p.players).filter((id): id is string => id !== null);
  return Object.fromEntries((await deps.store.getMembers(ids)).flatMap((m) => (m.elo === null ? [] : [[m.id, m.elo]])));
}

/** Cómo quedarían los cruces ahora mismo. No guarda nada. */
export async function preview(deps: Deps, s: CompetitionState): Promise<CompetitionState> {
  return previewDraw(s, await elosOf(deps, s), await contextOf(deps));
}

export const publish = (deps: Deps, admin: string, id: string): Promise<CompetitionState> =>
  update(deps, id, async (s, ctx) => publishDraw(s, await elosOf(deps, s), admin, ctx));

export const decide = (deps: Deps, admin: string, id: string, fixtureId: string, decision: Decision): Promise<CompetitionState> =>
  update(deps, id, (s, ctx) => decideFixture(s, fixtureId, decision, admin, ctx));

export async function cancelAll(deps: Deps, admin: string, id: string, why: string): Promise<CompetitionState> {
  const reason = parseReason(why);
  return update(deps, id, (s, ctx) => cancelCompetition(s, reason, admin, ctx), { reason: `Se ha cancelado la competición. ${reason}` });
}
