/** La vista del Resumen: KPIs, barras y porcentajes, sin NaN cuando no hay datos. */
import { describe, expect, it } from 'vitest';
import type { ClubStats } from '@/lib/store/types';
import { summarize } from '../summary';

const EMPTY: ClubStats = {
  byStatus: { aprobado: 0, pendiente: 0, rechazado: 0, suspendido: 0, borrado: 0 },
  gender: { mujer: 0, hombre: 0, nd: 0 },
  withPhoto: 0, withMail: 0, measured: 0, elos: [],
  matches30: 0, matches90: 0, reserved30: 0, short30: 0,
  kind30: { todos: 0, femenino: 0, masculino: 0, mixto: 0 },
  amistosos30: 0, competitivos30: 0,
  court30: { sin_reservar: 0, reservada: 0, no_conseguida: 0 },
};

const stats = (patch: Partial<ClubStats>): ClubStats => ({ ...EMPTY, ...patch });

describe('summarize', () => {
  it('resume los KPIs y porcentajes del club', () => {
    const v = summarize(stats({
      byStatus: { aprobado: 10, pendiente: 2, rechazado: 1, suspendido: 1, borrado: 3 },
      gender: { mujer: 4, hombre: 6, nd: 0 },
      withPhoto: 5, withMail: 9, measured: 4, elos: [1000, 1200, 1400],
      matches30: 8, matches90: 20, reserved30: 6,
    }));
    expect(v.kpis).toEqual([
      { label: 'Socios activos', value: '10' },
      { label: 'Pendientes de revisar', value: '2' },
      { label: 'Partidos (30 días)', value: '8' },
      { label: 'Pista reservada', value: '75 %' }, // 6 de 8
    ]);
    expect(v.socios.conFoto).toBe('50 %'); // 5 de 10
    expect(v.socios.correos).toBe('90 %'); // 9 de 10
    expect(v.nivel.medio).toBe('3,0'); // media de 1000/1200/1400 = 1200 → nivel 3,0
    expect(v.nivel.medido).toBe('40 %'); // 4 de 10
  });

  it('dice cuántos partidos se quedaron sin cuatro', () => {
    expect(summarize(stats({ matches30: 8, matches90: 8, short30: 2 })).actividad.sinCuatro).toBe('2 de 10 (20 %)');
    expect(summarize(stats({ short30: 3 })).actividad).toMatchObject({ sinCuatro: '3 de 3 (100 %)', hasData: true });
    expect(summarize(EMPTY).actividad.sinCuatro).toBe('0');
  });

  it('ordena las bandas de nivel de menor a mayor y cuenta cada socio', () => {
    const v = summarize(stats({
      byStatus: { ...EMPTY.byStatus, aprobado: 3 },
      elos: [820, 820, 1900], // Iniciación, Iniciación, Competición
    }));
    expect(v.nivel.bandas.map((b) => b.label)).toEqual(['Iniciación', 'Básico', 'Medio', 'Medio alto', 'Avanzado', 'Competición']);
    expect(v.nivel.bandas[0].count).toBe(2); // dos en Iniciación
    expect(v.nivel.bandas[0].fraction).toBe(1); // es la banda mayor
    expect(v.nivel.bandas.at(-1)?.count).toBe(1); // uno en Competición
  });

  it('un club vacío no da NaN: porcentajes a «—» y bloques sin datos', () => {
    const v = summarize(EMPTY);
    expect(v.kpis[3].value).toBe('—'); // pista reservada sin partidos
    expect(v.socios.conFoto).toBe('—');
    expect(v.nivel.medio).toBe('—');
    expect(v.socios.hasData).toBe(false);
    expect(v.nivel.hasData).toBe(false);
    expect(v.actividad.hasData).toBe(false);
  });
});
