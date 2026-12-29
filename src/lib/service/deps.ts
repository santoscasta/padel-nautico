import { can, type Permission, type Role } from '@/lib/domain/roles';
import type { Member, Store } from '@/lib/store/types';

export type Deps = Readonly<{ store: Store; now: () => number; adminEmails: ReadonlyArray<string> }>;

/** No existe o no se puede ver: a la persona se le dice lo mismo. */
export class NotFoundError extends Error {}

export const TEXT_NO_MATCH = 'No encontramos este partido. Puede que sea privado o que el enlace esté incompleto.';
export const GONE = 'Socio dado de baja';

export const shortName = (m: Member | null | undefined): string =>
  m?.firstName && m.lastName ? `${m.firstName} ${m.lastName.charAt(0).toUpperCase()}.` : GONE;
export const fullName = (m: Member | null | undefined): string =>
  m?.firstName && m.lastName ? `${m.firstName} ${m.lastName}` : GONE;

/** Qué cargo tiene de verdad: el correo de Google manda y, sin alta aprobada, no hay cargo. */
export function roleOf({ adminEmails }: Pick<Deps, 'adminEmails'>, member: Member | null, googleEmail: string | null): Role {
  if (member?.status !== 'aprobado') return 'socio';
  return googleEmail !== null && adminEmails.includes(googleEmail) ? 'super' : member.role;
}

/** Todos los que ayudan a llevar la app: primero los de la configuración y después los nombrados. */
export async function activeStaff({ store, adminEmails }: Deps): Promise<ReadonlyArray<Member>> {
  const [supers, named] = await Promise.all([store.membersByEmail(adminEmails), store.membersWithRole()]);
  const active = supers.filter((m) => m.status === 'aprobado');
  return [...active, ...named.filter((m) => !active.some((s) => s.id === m.id))];
}

/** Quien del equipo tiene ese permiso. Para avisar o decidir, siempre esta lista y no la del equipo entero. */
export async function staffFor(deps: Deps, permission: Permission): Promise<ReadonlyArray<Member>> {
  return (await activeStaff(deps)).filter((m) => can(roleOf(deps, m, m.email), permission));
}
