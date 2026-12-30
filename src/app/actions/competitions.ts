'use server';
import { z } from 'zod';
import { isDay } from '@/lib/domain/time';
import * as admin from '@/lib/service/competition-admin';
import * as dates from '@/lib/service/fixtures';
import * as pairs from '@/lib/service/pairs';
import { withOrigin } from '@/lib/view/origin';
import { asMember, asStaff, type Result } from './run';

const Id = z.uuid();
/** Los cruces se llaman como su competición, más grupo, ronda y posición. */
const FixtureId = z.string().regex(/^[0-9a-f-]{36}(-g\d{1,2})?-r\d{1,2}-\d{1,2}$/i);
const Code = z.string().regex(/^[\w-]{16}$/);
const DayText = z.string().refine(isDay);
const DateInput = z.object({ day: DayText, time: z.string().regex(/^\d{2}:\d{2}$/) });
const Reason = z.string().max(400);
const Level = z.number().int().min(10).max(70);
const NewCompetition = z.object({
  format: z.enum(['liga', 'torneo']),
  name: z.string().trim().max(80),
  kind: z.enum(['todos', 'femenino', 'masculino']),
  range: z.object({ min: Level, max: Level }),
  maxPairs: z.number().int(),
  closesOn: DayText,
  startsOn: DayText,
  roundWeeks: z.union([z.literal(1), z.literal(2)]),
});
const DecisionInput = z.discriminatedUnion('type', [
  z.object({ type: z.literal('gana'), pairId: Id }),
  z.object({ type: z.literal('mas_dias') }),
  z.object({ type: z.literal('sin_jugar') }),
]);

const pageOf = (id: string): string => `/app/competiciones/${id}`;

/* Inscripción */

export async function proposePair(id: string, partnerId: string): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await pairs.proposePair(deps, member.id, Id.parse(id), Id.parse(partnerId));
    return { message: 'Propuesta enviada.' };
  });
}
export async function createPairLink(id: string): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await pairs.inviteByLink(deps, member.id, Id.parse(id));
    return { message: 'Enlace listo. Envíaselo a tu pareja.' };
  });
}
export async function acceptPair(id: string, pairId: string): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await pairs.acceptPair(deps, member.id, Id.parse(id), Id.parse(pairId));
    return { message: 'Hecho. Ya sois pareja.' };
  });
}
export async function acceptPairLink(id: string, code: string): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await pairs.joinByLink(deps, member.id, Id.parse(id), Code.parse(code));
    return { message: 'Hecho. Ya sois pareja.', href: pageOf(id) };
  });
}
export async function declinePair(id: string, pairId: string): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await pairs.declinePair(deps, member.id, Id.parse(id), Id.parse(pairId));
    return { message: 'Hecho. Se lo decimos.' };
  });
}
/** `proposal`: aún no la había aceptado nadie. Solo cambia lo que se dice. */
export async function withdrawPair(id: string, pairId: string, proposal = false): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await pairs.withdraw(deps, member.id, Id.parse(id), Id.parse(pairId));
    return { message: proposal ? 'Propuesta cancelada.' : 'Pareja retirada.' };
  });
}

/* Jugar un cruce */

export async function proposeDate(id: string, fixtureId: string, input: unknown): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    const m = await dates.proposeDate(deps, member.id, Id.parse(id), FixtureId.parse(fixtureId), DateInput.parse(input));
    return { message: 'Fecha propuesta. Faltan los demás.', href: withOrigin(`/app/partidos/${m.id}`, id) };
  });
}
export async function acceptDate(matchId: string): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await dates.acceptDate(deps, member.id, Id.parse(matchId));
    return { message: 'Contamos contigo.' };
  });
}
export async function refuseDate(matchId: string): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    const m = await dates.refuseDate(deps, member.id, Id.parse(matchId));
    return { message: 'Fecha descartada. Podéis proponer otra.', href: m.fixture ? pageOf(m.fixture.competitionId) : undefined };
  });
}
export async function reportNotPlayed(matchId: string): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await dates.reportNotPlayed(deps, member.id, Id.parse(matchId));
    return { message: 'Anotado. Decidirá un administrador.' };
  });
}

/* Administración */

export async function createCompetition(input: unknown): Promise<Result> {
  return asStaff('torneos', async ({ member }, deps) => {
    await admin.createCompetition(deps, member.id, NewCompetition.parse(input));
    return { message: 'Competición creada. La inscripción está abierta.' };
  });
}
export async function extendRegistration(id: string, closesOn: string): Promise<Result> {
  return asStaff('torneos', async (_, deps) => {
    await admin.extend(deps, Id.parse(id), DayText.parse(closesOn));
    return { message: 'Inscripción ampliada.' };
  });
}
export async function publishCompetition(id: string): Promise<Result> {
  return asStaff('torneos', async ({ member }, deps) => {
    await admin.publish(deps, member.id, Id.parse(id));
    return { message: 'Cruces publicados.' };
  });
}
export async function decideFixture(id: string, fixtureId: string, decision: unknown): Promise<Result> {
  return asStaff('torneos', async ({ member }, deps) => {
    await admin.decide(deps, member.id, Id.parse(id), FixtureId.parse(fixtureId), DecisionInput.parse(decision));
    return { message: 'Hecho.' };
  });
}
export async function adminWithdrawPair(id: string, pairId: string): Promise<Result> {
  return asStaff('torneos', async ({ member }, deps) => {
    await pairs.withdraw(deps, member.id, Id.parse(id), Id.parse(pairId));
    return { message: 'Pareja retirada.' };
  });
}
export async function cancelCompetition(id: string, reason: string): Promise<Result> {
  return asStaff('torneos', async ({ member }, deps) => {
    await admin.cancelAll(deps, member.id, Id.parse(id), Reason.parse(reason));
    return { message: 'Competición cancelada.' };
  });
}
