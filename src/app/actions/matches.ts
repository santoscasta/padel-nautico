'use server';
import { z } from 'zod';
import type { Teams } from '@/lib/domain/match';
import { when } from '@/lib/domain/notices';
import * as matches from '@/lib/service/matches';
import { parseReason } from '@/lib/service/members';
import { asMember, asStaff, type Result } from './run';

const Id = z.uuid();
const SeatNumber = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);
const Clock = z.string().regex(/^\d{2}:\d{2}$/);
const Range = z.enum(['parecido', 'amplio', 'cualquiera']);
const SameKind = z.enum(['todos', 'femenino', 'masculino']);
const Kind = z.enum([...SameKind.options, 'mixto']);
const Court = z.number().int().min(1).max(4);
const NewMatch = z.object({
  day: z.string().max(10), time: Clock, visibility: z.enum(['abierto', 'privado']), range: Range, kind: Kind,
  court: Court.nullable(), friendly: z.boolean().optional(),
  repeatOf: Id.nullish(), invite: z.array(Id).max(30).optional(),
});
const Conditions = z.object({ range: Range.nullable(), kind: Kind.nullable(), friendly: z.boolean() });
const Positions = z.array(Id.nullable()).length(4);
const Pair = z.tuple([Id, Id]);
const Score = z.object({
  teams: z.object({ a: Pair, b: Pair }),
  sets: z.array(z.object({ a: z.number().int().min(0).max(7), b: z.number().int().min(0).max(7) })).min(1).max(3),
});
export type ScoreInput = { teams: Teams; sets: ReadonlyArray<{ a: number; b: number }> };

export async function createMatch(input: matches.NewMatch): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    const m = await matches.createMatch(deps, member.id, NewMatch.parse(input));
    return { href: `/app/partidos/${m.id}?creado=1` };
  });
}

export async function joinMatch(id: string, seat: number, code: string | null, mate: string | null = null): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await matches.joinMatch(deps, member.id, Id.parse(id), SeatNumber.parse(seat), z.string().max(32).nullable().parse(code), Id.nullable().parse(mate));
    return { message: mate ? 'Ya estás en el partido. Le hemos guardado plaza a tu pareja.' : 'Ya estás en el partido.' };
  });
}

export async function moveSeat(id: string, seat: number): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await matches.moveSeat(deps, member.id, Id.parse(id), SeatNumber.parse(seat));
    return { message: 'Has cambiado de plaza.' };
  });
}

export async function arrangeSeats(id: string, seats: ReadonlyArray<string | null>, seen: ReadonlyArray<string | null>): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await matches.arrangeSeats(deps, member.id, Id.parse(id), Positions.parse(seats), Positions.parse(seen));
    return { message: 'Posiciones guardadas.' };
  });
}

export async function leaveMatch(id: string): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await matches.leaveMatch(deps, member.id, Id.parse(id));
    return { message: 'Te has dado de baja.', href: '/app' };
  });
}

export async function takeCharge(id: string): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await matches.takeCharge(deps, member.id, Id.parse(id));
    return { message: 'Te encargas tú de la pista.' };
  });
}

export async function setCourt(id: string, number: number, holderId: string): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await matches.setCourt(deps, member.id, Id.parse(id), Court.parse(number), Id.parse(holderId));
    return { message: 'Pista guardada.' };
  });
}

export async function noCourt(id: string): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await matches.noCourt(deps, member.id, Id.parse(id));
    return { message: 'Avisado: no hay pista.' };
  });
}

export async function clearCourt(id: string): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await matches.clearCourt(deps, member.id, Id.parse(id));
    return { message: 'Pista quitada.' };
  });
}

export async function changeTime(id: string, time: string): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await matches.changeTime(deps, member.id, Id.parse(id), Clock.parse(time));
    return { message: 'Hora cambiada.' };
  });
}

export async function openToAll(id: string, range: string, kind: string): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await matches.openToAll(deps, member.id, Id.parse(id), Range.parse(range), SameKind.parse(kind));
    return { message: 'Ahora lo ven todos los socios.' };
  });
}

export async function editConditions(id: string, input: matches.ConditionsInput): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await matches.editConditions(deps, member.id, Id.parse(id), Conditions.parse(input));
    return { message: 'Condiciones guardadas. Nadie pierde su plaza.' };
  });
}

export async function cancelMatch(id: string): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await matches.cancelMatch(deps, member.id, Id.parse(id));
    return { message: 'Partido cancelado.' };
  });
}

export async function sendResult(id: string, input: ScoreInput, isCounter: boolean): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    const { teams, sets } = Score.parse(input);
    const send = isCounter ? matches.counterResult : matches.proposeResult;
    await send(deps, member.id, Id.parse(id), teams, sets);
    return { href: `/app/partidos/${id}` };
  });
}

export async function answerResult(id: string, answer: string): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    const kind = z.enum(['confirmar', 'aceptar', 'rechazar']).parse(answer);
    const { status } = await matches.answerResult(deps, member.id, Id.parse(id), kind);
    if (kind !== 'rechazar') return { message: 'Resultado confirmado.' };
    return { message: status === 'en_revision' ? 'Decidirá un administrador.' : 'El partido se queda sin resultado.' };
  });
}

const VERDICTS = { primera: 'Vale la primera versión.', segunda: 'Vale la segunda versión.', anular: 'Queda sin resultado.' } as const;

export async function adminCancel(id: string, reason: string): Promise<Result> {
  return asStaff('partidos', async ({ member }, deps) => {
    const why = parseReason(reason);
    const m = await matches.adminCancel(deps, member.id, Id.parse(id), why);
    return { message: 'Partido cancelado.', log: { action: 'partido_cancelado', memberId: null, detail: `${when(m)}. Motivo: ${why}` } };
  });
}

export async function adminRemove(id: string, target: string, reason: string): Promise<Result> {
  return asStaff('partidos', async ({ member }, deps) => {
    const why = parseReason(reason);
    const m = await matches.adminRemove(deps, member.id, Id.parse(id), Id.parse(target), why);
    return { message: 'Jugador quitado.', log: { action: 'jugador_quitado', memberId: target, detail: `${when(m)}. Motivo: ${why}` } };
  });
}

export async function adminDecide(id: string, verdict: string): Promise<Result> {
  return asStaff('resultados', async ({ member }, deps) => {
    const chosen = z.enum(['primera', 'segunda', 'anular']).parse(verdict);
    const m = await matches.adminDecide(deps, member.id, Id.parse(id), chosen);
    return { message: 'Resultado decidido.', log: { action: 'resultado_decidido', memberId: null, detail: `${when(m)}. ${VERDICTS[chosen]}` } };
  });
}
