import { expect, it } from 'vitest';
import { unattendedText } from '../admin-decision';

it('en liga, sin decisión nadie suma', () => {
  expect(unattendedText('liga', '4 de enero, 10:00', 'Ana y Eva'))
    .toBe('Si nadie decide antes del 4 de enero, 10:00, el cruce se cierra sin jugar y ninguna pareja suma puntos.');
});

it('en torneo, gana quien propuso fecha primero; si nadie lo hizo, ninguna', () => {
  expect(unattendedText('torneo', '4 de enero, 10:00', 'Ana y Eva'))
    .toBe('Si nadie decide antes del 4 de enero, 10:00, gana la pareja que propuso fecha primero: Ana y Eva.');
  expect(unattendedText('torneo', '4 de enero, 10:00', null))
    .toBe('Si nadie decide antes del 4 de enero, 10:00, no gana ninguna pareja, porque ninguna propuso fecha.');
});
