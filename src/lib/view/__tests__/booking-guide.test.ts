import { describe, expect, it } from 'vitest';
import { bookingSteps } from '../booking-guide';

describe('bookingSteps', () => {
  it('dice qué marcar en la web del club para este partido', () => {
    expect(bookingSteps({ day: '2026-12-25', time: '19:30' })).toEqual([
      'Entra con tu cuenta de socio.',
      'Ve a «Reserva de espacios», «Club Náutico Sevilla» y «Pádel».',
      'Elige el viernes 25 y pulsa «Continuar».',
      'Marca un hueco verde de 19:30 a 21:00, pulsa «Reservar» y termina el pago.',
    ]);
  });
  it('calcula el final del último turno', () => {
    expect(bookingSteps({ day: '2026-12-25', time: '21:00' }).at(-1)).toContain('de 21:00 a 22:30');
  });
});
