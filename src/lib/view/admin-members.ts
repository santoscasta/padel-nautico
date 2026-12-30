/** Socios y Equipo: lo que se enseña de cada persona y las direcciones de la lista y de su ficha. */
import { formatLevel } from '@/lib/domain/level';
import type { Role } from '@/lib/domain/roles';
import { fullName, roleOf, type Deps } from '@/lib/service/deps';
import type { Member, MemberStatus } from '@/lib/store/types';
import type { AbsencesByMember, AbsenceView } from './absences';

export type MemberView = Readonly<{
  id: string; status: MemberStatus; role: Role; name: string; firstName: string; lastName: string; memberNumber: string; email: string;
  level: string | null; absences: ReadonlyArray<AbsenceView>;
}>;

export const STATUS_NAMES: Readonly<Record<MemberStatus, string>> = {
  pendiente: 'Pendiente', aprobado: 'Aprobado', rechazado: 'Rechazado', suspendido: 'Suspendido', borrado: 'Dado de baja',
};

export const memberView = (deps: Pick<Deps, 'adminEmails'>, absences: AbsencesByMember) => (m: Member): MemberView => ({
  id: m.id, status: m.status, role: roleOf(deps, m, m.email), name: fullName(m),
  firstName: m.firstName ?? '', lastName: m.lastName ?? '', memberNumber: m.memberNumber ?? '', email: m.email ?? '',
  level: m.elo === null ? null : formatLevel(m.elo), absences: absences.get(m.id) ?? [],
});

export const absencesText = (n: number): string => (n === 1 ? '1 ausencia' : `${n} ausencias`);

/** Qué lista se está viendo. Va en la dirección, así que abrir y cerrar una ficha no la pierde. */
export type ListPlace = Readonly<{ section: 'socios' | 'equipo'; text: string; onlyAbsent: boolean }>;

export function listHref({ section, text, onlyAbsent }: ListPlace): string {
  const query = new URLSearchParams({ seccion: section, ...(text && { q: text }), ...(onlyAbsent && { ausencias: '1' }) });
  return `/app/admin?${query}`;
}
export const memberHref = (place: ListPlace, id: string): string => `${listHref(place)}&socio=${encodeURIComponent(id)}`;
