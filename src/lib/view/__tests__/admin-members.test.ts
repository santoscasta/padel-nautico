import { expect, it } from 'vitest';
import type { Member } from '@/lib/store/types';
import { absencesText, listHref, memberHref, memberView } from '../admin-members';

const marta: Member = {
  id: 'm', status: 'aprobado', role: 'gestor', firstName: 'Marta', lastName: 'Ejemplo', memberNumber: null, gender: 'nd', email: 'jefa@example.com',
  elo: 1300, rated: 12, played: 0, won: 0, mail: true, photo: null, reason: null, requestedAt: 0, decidedAt: 0,
};

it('la ficha conserva la búsqueda y el filtro de donde se abre', () => {
  expect(listHref({ section: 'socios', text: 'ana & luis', onlyAbsent: false })).toBe('/app/admin?seccion=socios&q=ana+%26+luis');
  expect(listHref({ section: 'socios', text: '', onlyAbsent: true })).toBe('/app/admin?seccion=socios&ausencias=1');
  expect(memberHref({ section: 'equipo', text: '', onlyAbsent: false }, 'm')).toBe('/app/admin?seccion=equipo&socio=m');
  // La misma dirección que llevan los avisos de ausencias.
  expect(memberHref({ section: 'socios', text: '', onlyAbsent: true }, 'm')).toBe('/app/admin?seccion=socios&ausencias=1&socio=m');
});

it('el cargo sale de la configuración antes que de lo guardado', () => {
  expect(memberView({ adminEmails: [] }, new Map())(marta)).toMatchObject({ name: 'Marta Ejemplo', role: 'gestor', level: '3,5', memberNumber: '', absences: [] });
  expect(memberView({ adminEmails: ['jefa@example.com'] }, new Map())(marta).role).toBe('super');
});

it('cuenta las ausencias en singular y en plural', () => {
  expect([absencesText(1), absencesText(2)]).toEqual(['1 ausencia', '2 ausencias']);
});
