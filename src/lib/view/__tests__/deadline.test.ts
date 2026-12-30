import { describe, expect, it } from 'vitest';
import { at, match } from '@/lib/domain/__tests__/helpers';
import { answerBy, matchLine } from '../deadline';

const until = at('2026-12-30', '14:08');

describe('el plazo para contestar no se confunde con la fecha del partido', () => {
  it('hoy, mañana y otro día', () => {
    expect(answerBy(until, at('2026-12-30', '10:00'))).toBe('Responde hoy antes de las 14:08');
    expect(answerBy(until, at('2026-12-29', '23:59'))).toBe('Responde mañana antes de las 14:08');
    expect(answerBy(until, at('2026-12-28', '10:00'))).toBe('Responde antes del miércoles 30 de diciembre a las 14:08');
  });
  it('cruza el año', () => {
    expect(answerBy(at('2027-01-01', '09:00'), at('2026-12-31', '23:30'))).toBe('Responde mañana antes de las 09:00');
  });
  it('la una va en singular', () => {
    expect(answerBy(at('2026-12-30', '13:30'), at('2026-12-30', '10:00'))).toBe('Responde hoy antes de las 13:30');
    expect(answerBy(at('2026-12-30', '01:15'), at('2026-12-30', '00:10'))).toBe('Responde hoy antes de la 01:15');
  });
  it('el partido lleva su propia línea', () => {
    expect(matchLine(match(['a'], { day: '2027-01-05' }))).toBe('Partido del martes 5 de enero\u00a0·\u00a019:30');
  });
});
