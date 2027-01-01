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

/** Lo que el equipo hace en Administración y queda en el historial. */
export type AdminAction =
  | 'alta_aprobada' | 'alta_rechazada' | 'suspendido' | 'readmitido' | 'datos_corregidos' | 'nivel_ajustado' | 'cargo_cambiado'
  | 'ausencia_descartada' | 'horas_guardadas' | 'partido_cancelado' | 'jugador_quitado' | 'resultado_decidido'
  | 'competicion_creada' | 'inscripcion_ampliada' | 'cruces_publicados' | 'cruce_decidido' | 'pareja_retirada' | 'competicion_cancelada';

export const ROLE_NAMES: Readonly<Record<Role, string>> = {
  socio: 'Socio', gestor: 'Gestor', admin: 'Administrador', super: 'Superadministrador',
};

export const can = (role: Role, permission: Permission): boolean => PERMISSIONS[role].includes(permission);
export const isStaff = (role: Role): boolean => role !== 'socio';
