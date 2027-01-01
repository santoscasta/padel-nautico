import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { membersOf, playersOf } from '@/lib/domain/competition/base';
import { instant } from '@/lib/domain/time';
import { demoStore } from '../seed';
import { demoId } from '../ids';

beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); });
afterEach(() => { vi.useRealTimers(); });

const WEEK = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'];

it.each(WEEK.flatMap((day) => [[day, '00:30'], [day, '12:00'], [day, '23:30']]))('el club de muestra enseña todas las fases (%s %s)', async (day, clock) => {
  vi.setSystemTime(instant(day, clock));
  const { competitions, ...store } = await demoStore();
  expect(store).toBeDefined();
  const states = await competitions.list(['inscripcion', 'en_juego', 'terminada'], 9);
  expect(states.map((s) => [s.competition.name, s.competition.status]).sort()).toEqual([
    ['Copa de Navidad', 'en_juego'], ['Liga de invierno', 'en_juego'], ['Torneo de otoño', 'terminada'], ['Torneo de primavera', 'inscripcion'],
  ]);
  const league = states.find((s) => s.competition.format === 'liga')!;
  const phases = league.fixtures.map((f) => f.status);
  for (const phase of ['jugado', 'por_decidir', 'con_fecha', 'sin_fecha']) expect(phases).toContain(phase);
  const decide = league.fixtures.find((f) => f.status === 'por_decidir')!;
  expect(playersOf(league, decide)).not.toContain(demoId(4));
  const autumn = states.find((s) => s.competition.status === 'terminada')!;
  expect(membersOf(autumn, autumn.competition.winners.flatMap((w) => w ?? []))).toContain(demoId(1));
  expect(await competitions.drifted(Date.now() + 1)).toEqual([]);
});
