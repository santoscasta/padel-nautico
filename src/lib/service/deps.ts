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

export async function activeAdmins({ store, adminEmails }: Deps): Promise<ReadonlyArray<Member>> {
  return (await store.membersByEmail(adminEmails)).filter((m) => m.status === 'aprobado');
}
