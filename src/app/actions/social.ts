'use server';
import { z } from 'zod';
import { isSlot, type SlotKey } from '@/lib/domain/availability';
import * as seats from '@/lib/service/seats';
import * as social from '@/lib/service/social';
import { asMember, asStaff, type Result } from './run';

const Id = z.uuid();
const Ids = z.array(Id).max(30);
const Slots = z.array(z.string().refine((s): s is SlotKey => isSlot(s))).max(21);

export async function waitForSeat(id: string, code: string | null): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await seats.waitForSeat(deps, member.id, Id.parse(id), z.string().max(32).nullable().parse(code));
    return { message: 'Estás en la lista de espera.' };
  });
}
export async function stopWaiting(id: string): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await seats.stopWaiting(deps, member.id, Id.parse(id));
    return { message: 'Has salido de la lista de espera.', href: '/app/mis-partidos' };
  });
}

export async function declineInvite(id: string): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await seats.declineInvite(deps, member.id, Id.parse(id));
    return { message: 'Hecho. Se lo decimos.', href: '/app/mis-partidos' };
  });
}
export async function inviteCompanions(id: string, ids: ReadonlyArray<string>): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await seats.inviteCompanions(deps, member.id, Id.parse(id), Ids.parse(ids));
    return { message: 'Invitaciones enviadas.' };
  });
}
export async function setMute(id: string, on: boolean): Promise<Result> {
  return asMember(async ({ member }, { store }) => {
    await store.social.setMute(member.id, Id.parse(id), z.boolean().parse(on));
    return { message: on ? 'No recibirás más invitaciones suyas.' : 'Podrá volver a invitarte.' };
  });
}

export async function saveCompanions(ids: ReadonlyArray<string>): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await social.saveCompanions(deps, member.id, Ids.parse(ids));
    return { message: ids.length === 1 ? 'Guardado en compañeros.' : 'Compañeros guardados.' };
  });
}
export async function removeCompanion(id: string): Promise<Result> {
  return asMember(async ({ member }, { store }) => {
    await store.social.removeCompanion(member.id, Id.parse(id));
    return { message: 'Quitado de compañeros.' };
  });
}

export async function saveAvailability(on: boolean, slots: ReadonlyArray<string>): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    const value = { on: z.boolean().parse(on), slots: Slots.parse(slots) };
    await social.setAvailability(deps, member.id, value);
    return { message: value.on ? 'Guardado. Te avisaremos.' : 'Avisos de partidos apagados.' };
  });
}

export async function reportAbsences(id: string, ids: ReadonlyArray<string>): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await social.reportAbsences(deps, member.id, Id.parse(id), Ids.parse(ids));
    return { message: ids.length > 0 ? 'Gracias. Lo verán los administradores.' : 'Deshecho.' };
  });
}
export async function dismissAbsence(matchId: string, memberId: string): Promise<Result> {
  return asStaff('socios', async ({ member }, deps) => {
    await social.dismissAbsence(deps, member.id, Id.parse(matchId), Id.parse(memberId));
    return { message: 'Ausencia descartada.', log: { action: 'ausencia_descartada', memberId, detail: null } };
  });
}
