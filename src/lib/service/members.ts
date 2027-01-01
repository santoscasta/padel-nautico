/** Alta, nivel, perfil y administración de socios. */
import { z } from 'zod';
import { RuleError } from '@/lib/domain/commands';
import { eloFromAnswers, eloOf, formatLevelFine, levelOf } from '@/lib/domain/level';
import type { Gender } from '@/lib/domain/match';
import { ROLE_NAMES, type MemberRole } from '@/lib/domain/roles';
import { minutesOf } from '@/lib/domain/time';
import { waiterOf } from '@/lib/domain/waitlist';
import type { Member } from '@/lib/store/types';
import { activeStaff, NotFoundError, roleOf, staffFor, type Deps } from './deps';
import { leaveAll } from './matches';
import { ACCESS_KIND } from './mail';
import { WELCOME_KIND } from './welcome';

const tidy = (s: string): string => s.trim().replace(/\s+/g, ' ');
const plainNumber = (s: string): string => s.replace(/\s/g, '').toUpperCase();
const NAME = /^[\p{L}][\p{L}\p{M}'’·. -]*$/u;

const person = {
  firstName: z.string().transform(tidy).pipe(z.string().min(2).max(40).regex(NAME, 'Escribe tu nombre.')),
  lastName: z.string().transform(tidy).pipe(z.string().min(2).max(60).regex(NAME, 'Escribe tus apellidos.')),
  // Es opcional: no todo el mundo se lo sabe. En blanco se guarda como `null`.
  memberNumber: z.string().transform((s) => plainNumber(s) || null).pipe(z.string().regex(/^[A-Z0-9-]{1,12}$/).nullable()),
};
const FIELD_TEXT: Readonly<Record<string, string>> = {
  firstName: 'Escribe tu nombre.',
  lastName: 'Escribe tus apellidos.',
  memberNumber: 'Usa solo letras, cifras y guiones, o déjalo en blanco.',
  gender: 'Elige una opción.',
  adult: 'Pádel Náutico es solo para mayores de 18 años.',
  privacy: 'Tienes que leer y aceptar la política de privacidad.',
};
const AltaSchema = z.object({
  ...person, gender: z.enum(['mujer', 'hombre', 'nd']), adult: z.literal(true), privacy: z.literal(true),
});
const PersonSchema = z.object(person);

export type FieldErrors = Readonly<Record<string, string>>;
export class FormError extends Error {
  constructor(readonly fields: FieldErrors) { super('Revisa los datos marcados.'); }
}
function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input);
  if (parsed.success) return parsed.data;
  const names = [...new Set(parsed.error.issues.map((i) => String(i.path[0])))];
  throw new FormError(Object.fromEntries(names.map((n) => [n, FIELD_TEXT[n] ?? 'Revisa este dato.'])));
}

export type Identity = Readonly<{ id: string; email: string | null; googleEmail: string | null; name: string | null }>;
export const isAdminIdentity = (deps: Deps, who: Identity): boolean =>
  who.googleEmail !== null && deps.adminEmails.includes(who.googleEmail);

/**
 * Solo la solicitud pendiente más antigua manda correo: mientras quede alguna sin revisar no sale otro.
 * Se mira después de guardarla, para que dos a la vez no se callen entre sí.
 */
async function isOldestPending({ store }: Deps, id: string): Promise<boolean> {
  const pending = await store.membersByStatus('pendiente');
  const [oldest] = pending.toSorted((a, b) => a.requestedAt - b.requestedAt || (a.id < b.id ? -1 : 1));
  return oldest?.id === id;
}

export async function requestAccess(deps: Deps, who: Identity, input: unknown): Promise<void> {
  const { firstName, lastName, memberNumber, gender } = parse(AltaSchema, input);
  const now = deps.now();
  const admin = isAdminIdentity(deps, who);
  const patch = {
    status: admin ? 'aprobado' as const : 'pendiente' as const,
    firstName, lastName, memberNumber, gender, email: who.googleEmail ?? who.email, reason: null,
    requestedAt: now, decidedAt: admin ? now : null, privacyAt: now,
  };
  const fresh: Member = { id: who.id, ...patch, role: 'socio', elo: null, rated: 0, played: 0, won: 0, mail: true, photo: null };
  const saved = (await deps.store.insertMember(fresh)) || (await deps.store.updateMember(who.id, ['rechazado'], patch));
  if (!saved) throw new RuleError('Tu solicitud ya está enviada.');
  if (admin) return;
  const [staff, mail] = await Promise.all([staffFor(deps, 'altas'), isOldestPending(deps, who.id)]);
  for (const a of staff) {
    await deps.store.addNotice({
      to: a.id, kind: ACCESS_KIND, text: 'Hay una solicitud de alta por revisar.', mail, href: '/app/admin',
      push: { text: 'Hay una solicitud de alta por revisar.', starts: null },
    }, false);
  }
}

export async function saveLevel(deps: Deps, id: string, answers: ReadonlyArray<number>): Promise<void> {
  const elo = eloFromAnswers(answers);
  if (elo === null) throw new RuleError('Elige una respuesta para seguir.');
  if (!(await deps.store.setInitialElo(id, elo))) {
    throw new RuleError('Tu nivel ya no depende del cuestionario. No se puede repetir.');
  }
}

/** `canAsk`: si hay proveedor de correo. Sin él no se guarda la dirección de quien se va. */
export async function deleteAccount(deps: Deps, id: string, word: string, canAsk = true): Promise<void> {
  if (word.trim().toUpperCase() !== 'BORRAR') throw new RuleError('Escribe BORRAR para confirmarlo.');
  const member = await deps.store.getMember(id);
  await leaveAll(deps, id, true);
  await deps.store.forget(id);
  if (canAsk && member && asksWhy(member)) await askWhy(deps, member.email);
}

/** Solo a socios en activo que aceptan correos. */
const asksWhy = (m: Member): m is Member & { email: string } => m.status === 'aprobado' && m.mail && m.email !== null;

/** La cuenta ya está borrada: si esto falla, no se le dice a la persona que ha fallado. */
async function askWhy({ store }: Deps, email: string): Promise<void> {
  try {
    await store.farewells.add(email);
  } catch (e: unknown) {
    console.error('[baja]', e instanceof Error ? e.message : e);
  }
}

// ── Administración. Quien llama comprueba antes el permiso. ──

export function parseReason(input: string): string {
  const reason = tidy(input);
  if (reason.length < 5 || reason.length > 200) throw new RuleError('Escribe un motivo de entre 5 y 200 caracteres.');
  return /[.!?]$/.test(reason) ? reason : `${reason}.`;
}

const account = (to: string, text: string, href: string) => ({
  to, kind: 'cuenta', text, mail: true, href, push: { text: 'Hay novedades sobre tu cuenta.', starts: null },
});
const alreadyDone = () => new RuleError('Otro administrador ya lo ha resuelto.');

/** Quién más tiene ese número de socio. */
export async function sharingNumber({ store }: Pick<Deps, 'store'>, who: Pick<Member, 'id' | 'memberNumber'>): Promise<ReadonlyArray<Member>> {
  if (who.memberNumber === null) return [];
  return (await store.membersWithNumber(plainNumber(who.memberNumber))).filter((m) => m.id !== who.id);
}

/** Lo que se ha comparado: el número y en qué situación está cada persona. Vacío si no coincide con nadie. */
export const comparisonOf = (number: string | null, sharing: ReadonlyArray<Pick<Member, 'id' | 'status'>>): string =>
  (sharing.length === 0 ? '' : [number, ...sharing.map((m) => `${m.id}:${m.status}`).toSorted()].join('|'));

/** `compared`: lo que tenía delante quien aprueba. Si ha cambiado, hay que volver a mirarlo. */
export async function approve(deps: Deps, id: string, compared = ''): Promise<void> {
  const member = await deps.store.getMember(id);
  if (member?.status !== 'pendiente') throw alreadyDone();
  if (comparisonOf(member.memberNumber, await sharingNumber(deps, member)) !== compared) {
    throw new RuleError(compared === ''
      ? `El número ${member.memberNumber} también lo tiene otra persona. Revisa la coincidencia antes de aprobar.`
      : 'La coincidencia ha cambiado mientras la mirabas. Vuelve a revisarla antes de aprobar.');
  }
  const ok = await deps.store.updateMember(id, ['pendiente'], { status: 'aprobado', reason: null, decidedAt: deps.now() });
  if (!ok) throw alreadyDone();
  const text = 'Ya puedes jugar. Busca un partido de tu nivel o crea el tuyo.';
  await deps.store.addNotice({ ...account(id, text, '/app'), kind: WELCOME_KIND }, true);
}

export async function reject(deps: Deps, id: string, why: string): Promise<void> {
  const reason = parseReason(why);
  const ok = await deps.store.updateMember(id, ['pendiente'], { status: 'rechazado', reason, decidedAt: deps.now() });
  if (!ok) throw alreadyDone();
  await deps.store.addNotice(account(id, `No hemos podido comprobar tu alta. Motivo: ${reason}`, '/alta'), true);
}

export async function suspend(deps: Deps, id: string, why: string): Promise<void> {
  const reason = parseReason(why);
  if ((await activeStaff(deps)).some((a) => a.id === id)) {
    throw new RuleError('No se puede suspender a alguien del equipo. Antes hay que quitarle el cargo.');
  }
  const ok = await deps.store.updateMember(id, ['aprobado'], { status: 'suspendido', reason, decidedAt: deps.now() }, 'socio');
  // Si un intento anterior se quedó a medias, repetirlo termina de darle de baja de sus partidos.
  if (!ok && (await deps.store.getMember(id))?.status !== 'suspendido') throw alreadyDone();
  if (ok) await deps.store.addNotice(account(id, `Tu acceso está suspendido. Motivo: ${reason}`, '/alta'), true);
  await leaveAll(deps, id, false);
}

export async function readmit(deps: Deps, id: string): Promise<void> {
  const ok = await deps.store.updateMember(id, ['suspendido'], { status: 'aprobado', reason: null, decidedAt: deps.now() });
  if (!ok) throw alreadyDone();
  await deps.store.addNotice(account(id, 'Vuelves a tener acceso a Pádel Náutico. Ya puedes jugar.', '/app'), true);
}

const notApproved = () => new RuleError('Solo se puede dar un cargo a un socio aprobado.');

/** Nombra, cambia o quita (`socio`) un cargo. Solo lo puede pedir el superadministrador. Devuelve si ha cambiado. */
export async function setRole(deps: Deps, id: string, role: MemberRole): Promise<boolean> {
  const member = await deps.store.getMember(id);
  if (member?.status !== 'aprobado') throw notApproved();
  if (roleOf(deps, member, member.email) === 'super') {
    throw new RuleError('El cargo de superadministrador no se cambia desde la app.');
  }
  if (member.role === role) return false;
  if (!(await deps.store.updateMember(id, ['aprobado'], { role }))) throw notApproved();
  await deps.store.addNotice(role === 'socio'
    ? account(id, 'Ya no tienes un cargo en Pádel Náutico. Sigues siendo socio como siempre.', '/app/perfil')
    : account(id, `Ahora eres ${ROLE_NAMES[role].toLowerCase()} de Pádel Náutico. Lo encontrarás en Administración.`, '/app/admin'), true);
  return true;
}

export async function correctMember(deps: Deps, id: string, input: unknown): Promise<void> {
  const data = parse(PersonSchema, input);
  const ok = await deps.store.updateMember(id, ['pendiente', 'aprobado', 'rechazado', 'suspendido'], data);
  if (!ok) throw new NotFoundError('No encontramos a nadie con esos datos.');
}

/** En un mixto decide qué plaza ocupa o espera: antes de cambiarlo hay que salir de los que están por jugar. */
export async function setGender(deps: Deps, id: string, gender: Gender): Promise<void> {
  const [mine, hopeful] = await Promise.all([deps.store.listForMember(id), deps.store.social.hopefulFor(id)]);
  const tied = mine.some((m) => m.status === 'programado' && m.kind === 'mixto') || hopeful.some((m) => m.kind === 'mixto' && waiterOf(m, id));
  if (tied) throw new RuleError('Tienes un partido mixto por jugar o esperas plaza en uno. Sal de él antes de cambiar esto.');
  await deps.store.updateMember(id, ['aprobado'], { gender });
}

const LevelInput = z.string().trim().regex(/^([1-6]([.,]\d)?|7([.,]0)?)$/).transform((v) => Math.round(Number(v.replace(',', '.')) * 10));

/** Corrige el nivel de otra persona. Los partidos ya jugados no se recalculan. */
export async function adjustLevel(deps: Deps, admin: string, id: string, level: string, why: string): Promise<void> {
  if (admin === id) throw new RuleError('Tu propio nivel lo tiene que ajustar otro administrador.');
  const parsed = LevelInput.safeParse(level);
  if (!parsed.success) throw new RuleError('Escribe un nivel entre 1,0 y 7,0, con un decimal como mucho.');
  const reason = parseReason(why);
  const before = (await deps.store.getMember(id))?.elo ?? null;
  if (before === null) throw new RuleError('Esa persona aún no tiene nivel.');
  if (levelOf(before) === parsed.data) throw new RuleError('Ese ya es su nivel.');
  const after = eloOf(parsed.data);
  if (!(await deps.store.adjustElo({ memberId: id, adminId: admin, before, after, reason }))) {
    throw new RuleError('Su nivel o su cuenta acaban de cambiar. Míralo otra vez.');
  }
  await deps.store.addNotice(account(id,
    `Un administrador ha ajustado tu nivel de ${formatLevelFine(before)} a ${formatLevelFine(after)}. Motivo: ${reason}`, '/app/perfil'), false);
}

const FIRST_HOUR = 9 * 60;
const LAST_HOUR = 21 * 60 + 30;
/** Devuelve las horas tal como quedan: sin repetir y en orden. */
export async function saveHours(deps: Deps, input: ReadonlyArray<string>): Promise<ReadonlyArray<string>> {
  const hours = [...new Set(input)].sort();
  if (hours.length === 0) throw new RuleError('Deja al menos una hora.');
  const valid = (h: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(h) && minutesOf(h) >= FIRST_HOUR && minutesOf(h) <= LAST_HOUR;
  if (!hours.every(valid)) throw new RuleError('Elige una hora entre las 09:00 y las 21:30.');
  if (hours.some((h, i) => i > 0 && minutesOf(h) - minutesOf(hours[i - 1]) < 90)) {
    throw new RuleError('Tiene que haber 90 minutos entre una hora y la siguiente.');
  }
  await deps.store.setHours(hours);
  return hours;
}
