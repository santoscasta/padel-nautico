import { describe, expect, it } from 'vitest';
import { addDays, bookingOpensAt, clockOf, dayLong, dayOf, instant, isDay, momentText, plusMinutes } from '../time';

describe('horas de Madrid', () => {
  it('convierte en invierno y en verano', () => {
    expect(new Date(instant('2026-12-26', '19:30')).toISOString()).toBe('2026-12-26T18:30:00.000Z');
    expect(new Date(instant('2026-07-01', '19:30')).toISOString()).toBe('2026-07-01T17:30:00.000Z');
  });

  it('acierta el día del cambio de hora', () => {
    expect(new Date(instant('2027-03-28', '00:00')).toISOString()).toBe('2027-03-27T23:00:00.000Z');
    expect(new Date(instant('2027-03-28', '09:00')).toISOString()).toBe('2027-03-28T07:00:00.000Z');
    expect(new Date(instant('2026-10-25', '09:00')).toISOString()).toBe('2026-10-25T08:00:00.000Z');
  });

  it('sabe en qué día está aunque en UTC sea el anterior', () => {
    const ms = Date.parse('2026-12-24T23:30:00Z');
    expect(dayOf(ms)).toBe('2026-12-25');
    expect(clockOf(ms)).toBe('00:30');
  });

  it('abre la reserva a las 00:00 del día anterior', () => {
    expect(bookingOpensAt('2026-12-26')).toBe(instant('2026-12-25', '00:00'));
  });

  it('suma días y minutos y escribe fechas', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(plusMinutes('19:30', 90)).toBe('21:00');
    expect(dayLong('2026-12-26')).toBe('sábado 26 de diciembre');
    expect(momentText(instant('2026-12-28', '21:10'))).toBe('lunes 28 a las 21:10');
    expect(isDay('2026-02-30')).toBe(false);
    expect(isDay('2026-02-28')).toBe(true);
  });
});
