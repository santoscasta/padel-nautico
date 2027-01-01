'use server';
import sharp from 'sharp';
import { z } from 'zod';
import { RuleError } from '@/lib/domain/commands';
import { TOPIC_IDS } from '@/lib/domain/notice-topic';
import { MEMBER_ROLES, ROLE_NAMES } from '@/lib/domain/roles';
import { canSendMail } from '@/lib/env';
import * as members from '@/lib/service/members';
import { signOut } from './session';
import { asMember, asStaff, asViewer, type Result } from './run';

const Id = z.uuid();
const Compared = z.string().max(20_000);
const MAX_PHOTO = 5 * 1024 * 1024;
const PHOTO_SIDE = 256;

export async function requestAccess(input: Record<string, unknown>): Promise<Result> {
  return asViewer(async ({ identity }, deps) => {
    await members.requestAccess(deps, identity, input);
  });
}

export async function saveLevel(answers: number[]): Promise<Result> {
  return asViewer(async ({ identity }, deps) => {
    await members.saveLevel(deps, identity.id, z.array(z.number().int()).max(10).parse(answers));
    return { href: '/alta' };
  });
}

export async function deleteAccount(word: string): Promise<Result> {
  const result = await asViewer(async ({ identity }, deps) => {
    await members.deleteAccount(deps, identity.id, z.string().max(20).parse(word), canSendMail());
  });
  return result.ok ? signOut() : result;
}

export async function setMail(on: boolean): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await deps.store.updateMember(member.id, ['aprobado'], { mail: z.boolean().parse(on) });
    return { message: on ? 'Recibirás avisos por correo.' : 'Ya no recibirás avisos por correo.' };
  });
}

export async function setQuiet(topics: ReadonlyArray<string>): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    const quiet = [...new Set(z.array(z.enum(TOPIC_IDS)).max(TOPIC_IDS.length).parse(topics))];
    await deps.store.updateMember(member.id, ['aprobado'], { quiet });
    return { message: 'Guardado.' };
  });
}

export async function setGender(gender: string): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await members.setGender(deps, member.id, z.enum(['mujer', 'hombre', 'nd']).parse(gender));
    return { message: 'Guardado.' };
  });
}

/** Se vuelve a codificar en el servidor: así solo se guarda la imagen, sin ubicación ni otros metadatos. */
async function toWebp(file: File): Promise<Buffer> {
  try {
    return await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 50_000_000 })
      .rotate().resize(PHOTO_SIDE, PHOTO_SIDE, { fit: 'cover' }).webp({ quality: 82 }).toBuffer();
  } catch {
    throw new RuleError('No hemos podido leer esa imagen. Prueba con otra.');
  }
}

export async function savePhoto(form: FormData): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    const file = form.get('foto');
    if (!(file instanceof File) || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > MAX_PHOTO) {
      throw new RuleError('Elige una imagen JPG, PNG o WebP de hasta 5 MB.');
    }
    const photo = await deps.store.savePhoto(member.id, new Uint8Array(await toWebp(file)));
    await deps.store.updateMember(member.id, ['aprobado'], { photo });
    return { message: 'Foto guardada.' };
  });
}

export async function removePhoto(): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    await deps.store.updateMember(member.id, ['aprobado'], { photo: null });
    await deps.store.deletePhoto(member.id);
    return { message: 'Foto quitada.' };
  });
}

export async function openNotice(id: string): Promise<Result> {
  return asMember(async ({ member }, deps) => deps.store.markRead(member.id, z.union([Id, z.literal('todos')]).parse(id)));
}

const because = (reason: string): string => `Motivo: ${members.parseReason(reason)}`;

/** `reviewed`: con cuántas personas del mismo número se ha comparado antes de aprobar. */
export async function approve(id: string, compared = ''): Promise<Result> {
  return asStaff('altas', async (_, deps) => {
    await members.approve(deps, Id.parse(id), Compared.parse(compared));
    return { message: 'Alta aprobada.', log: { action: 'alta_aprobada', memberId: id, detail: null } };
  });
}
export async function reject(id: string, reason: string): Promise<Result> {
  return asStaff('altas', async (_, deps) => {
    await members.reject(deps, Id.parse(id), z.string().parse(reason));
    return { message: 'Alta rechazada.', log: { action: 'alta_rechazada', memberId: id, detail: because(reason) } };
  });
}
export async function suspend(id: string, reason: string): Promise<Result> {
  return asStaff('socios', async (_, deps) => {
    await members.suspend(deps, Id.parse(id), z.string().parse(reason));
    return { message: 'Acceso suspendido.', log: { action: 'suspendido', memberId: id, detail: because(reason) } };
  });
}
export async function readmit(id: string): Promise<Result> {
  return asStaff('socios', async (_, deps) => {
    await members.readmit(deps, Id.parse(id));
    return { message: 'Vuelve a tener acceso.', log: { action: 'readmitido', memberId: id, detail: null } };
  });
}
export async function correctMember(id: string, input: Record<string, unknown>): Promise<Result> {
  return asStaff('socios', async (_, deps) => {
    await members.correctMember(deps, Id.parse(id), input);
    return { message: 'Datos corregidos.', log: { action: 'datos_corregidos', memberId: id, detail: null } };
  });
}
export async function adjustLevel(id: string, level: string, reason: string): Promise<Result> {
  return asStaff('socios', async ({ member }, deps) => {
    await members.adjustLevel(deps, member.id, Id.parse(id), z.string().max(5).parse(level), z.string().parse(reason));
    return { message: 'Nivel ajustado.', log: { action: 'nivel_ajustado', memberId: id, detail: `Nivel ${level}. ${because(reason)}` } };
  });
}
export async function saveHours(hours: string[]): Promise<Result> {
  return asStaff('horas', async (_, deps) => {
    const saved = await members.saveHours(deps, z.array(z.string().max(5)).max(20).parse(hours));
    return { message: 'Horas guardadas.', log: { action: 'horas_guardadas', memberId: null, detail: saved.join(', ') } };
  });
}
export async function setRole(id: string, role: string): Promise<Result> {
  return asStaff('cargos', async (_, deps) => {
    const chosen = z.enum(MEMBER_ROLES).parse(role);
    const changed = await members.setRole(deps, Id.parse(id), chosen);
    return { message: 'Cargo guardado.', log: changed ? { action: 'cargo_cambiado', memberId: id, detail: ROLE_NAMES[chosen] } : null };
  });
}
