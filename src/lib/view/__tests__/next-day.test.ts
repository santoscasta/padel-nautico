import { expect, it } from 'vitest';
import { jumpText, nextDayWith } from '../next-day';

const TODAY = '2026-12-30';

it('busca el primer día posterior con partidos', () => {
  expect(nextDayWith(['2027-01-02', '2026-12-31', '2026-12-29'], TODAY, TODAY)).toEqual({ day: '2026-12-31', name: 'mañana' });
  expect(nextDayWith(['2027-01-02'], TODAY, TODAY)).toEqual({ day: '2027-01-02', name: 'el sábado 2' });
});

it('«mañana» es respecto a hoy, no al día que se mira', () => {
  expect(nextDayWith(['2027-01-01'], '2026-12-31', TODAY)).toEqual({ day: '2027-01-01', name: 'el viernes 1' });
});

it('no propone nada si no hay más', () => {
  expect(nextDayWith([TODAY, '2026-12-29'], TODAY, TODAY)).toBeNull();
});

it('el botón dice cuántos partidos hay y cuándo', () => {
  expect(jumpText('mañana', 1)).toBe('Ver el partido de mañana');
  expect(jumpText('el viernes 1', 4)).toBe('Ver los 4 partidos del viernes\u00a01');
});
