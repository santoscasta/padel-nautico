import { expect, it } from 'vitest';
import { instant } from '@/lib/domain/time';
import { periodOf } from '../progress';

const on = (day: string) => ({ createdAt: instant(day, '20:00') });

it('dice de qué fecha a qué fecha va la evolución', () => {
  expect(periodOf([on('2026-12-28'), on('2026-11-02'), on('2026-10-12')])).toBe('del 12 oct al 28 dic de 2026');
  expect(periodOf([on('2027-01-03'), on('2026-12-12')])).toBe('del 12 dic de 2026 al 3 ene de 2027');
  expect(periodOf([on('2026-12-28'), on('2026-12-28')])).toBe('el 28 dic de 2026');
});
