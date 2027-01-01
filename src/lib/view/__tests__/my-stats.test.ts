import { expect, it } from 'vitest';
import { at, match } from '@/lib/domain/__tests__/helpers';
import { myStats } from '../my-stats';

const NOW = at('2026-12-24', '12:00');
type Outcome = 'gana' | 'pierde' | 'empata' | 'ajuste';
/** Del más reciente al más antiguo, como los da el almacén. */
const entries = (...list: Outcome[]) => list.map((outcome, i) => ({ outcome, before: 1200, after: 1300 - i * 10 }));
const me = { rated: 8, won: 5 };

it('cuenta victorias, racha de ahora, mejor racha, mejor nivel y partidos del mes', () => {
  const games = [match(['a'], { day: '2026-12-02', status: 'cerrado' }), match(['a'], { day: '2026-12-20', status: 'sin_resultado' }),
    match(['a'], { day: '2026-11-30', status: 'cerrado' }), match(['a'], { day: '2026-12-30' })];
  const stats = myStats(me, entries('gana', 'ajuste', 'gana', 'pierde', 'gana', 'gana', 'gana', 'pierde'), games, NOW);
  expect(stats).toEqual([
    { name: 'Victorias', value: '63 %' }, { name: 'Racha', value: '2 victorias' }, { name: 'Mejor racha', value: '3 victorias' },
    { name: 'Tu mejor nivel', value: '3,50' }, { name: 'Partidos en diciembre', value: '2' },
  ]);
});

it('una derrota o un empate cortan la racha', () => {
  const value = (...list: Outcome[]) => myStats(me, entries(...list), [], NOW)?.find((s) => s.name === 'Racha')?.value;
  expect(value('pierde', 'gana', 'gana')).toBe('1 derrota');
  expect(value('pierde', 'pierde', 'gana')).toBe('2 derrotas');
  expect(value('empata', 'gana', 'gana')).toBe('Empate en el último');
});

it('con menos de tres partidos que cuenten no enseña nada', () => {
  expect(myStats({ rated: 2, won: 2 }, entries('gana', 'gana'), [], NOW)).toBeNull();
});
