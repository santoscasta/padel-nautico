import { describe, expect, it } from 'vitest';
import { can, isStaff, type Permission, type Role } from '../roles';

const ALL: ReadonlyArray<Permission> = ['altas', 'resultados', 'socios', 'horas', 'partidos', 'torneos', 'cargos'];
const granted = (role: Role) => ALL.filter((p) => can(role, p));

describe('cargos', () => {
  it('da a cada cargo lo suyo y nada más', () => {
    expect(granted('socio')).toEqual([]);
    expect(granted('gestor')).toEqual(['altas', 'resultados']);
    expect(granted('admin')).toEqual(['altas', 'resultados', 'socios', 'horas', 'partidos', 'torneos']);
    expect(granted('super')).toEqual(ALL);
  });
  it('distingue a quien ayuda a llevar la app', () => {
    expect((['socio', 'gestor', 'admin', 'super'] as const).map(isStaff)).toEqual([false, true, true, true]);
  });
});
