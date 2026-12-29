/** Cargos de quienes ayudan a llevar la app y qué puede hacer cada uno. */

/** Lo que se guarda en la base de datos. El superadministrador no se guarda: sale de ADMIN_EMAILS. */
export const MEMBER_ROLES = ['socio', 'gestor', 'admin'] as const;
export type MemberRole = (typeof MEMBER_ROLES)[number];
export type Role = MemberRole | 'super';

export type Permission = 'altas' | 'resultados' | 'socios' | 'horas' | 'partidos' | 'torneos' | 'cargos';

const GESTOR: ReadonlyArray<Permission> = ['altas', 'resultados'];
const ADMIN: ReadonlyArray<Permission> = [...GESTOR, 'socios', 'horas', 'partidos', 'torneos'];
const PERMISSIONS: Readonly<Record<Role, ReadonlyArray<Permission>>> = {
  socio: [], gestor: GESTOR, admin: ADMIN, super: [...ADMIN, 'cargos'],
};

export const ROLE_NAMES: Readonly<Record<Role, string>> = {
  socio: 'Socio', gestor: 'Gestor', admin: 'Administrador', super: 'Superadministrador',
};

export const can = (role: Role, permission: Permission): boolean => PERMISSIONS[role].includes(permission);
export const isStaff = (role: Role): boolean => role !== 'socio';
