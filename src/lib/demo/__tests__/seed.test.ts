import { expect, it } from 'vitest';
import { demoStore } from '../seed';

it('el club de muestra trae una liga en juego y un torneo abierto', async () => {
  const { competitions } = await demoStore();
  const states = await competitions.list(['inscripcion', 'en_juego'], 9);
  expect(states.map((s) => [s.competition.format, s.competition.status])).toEqual([['torneo', 'inscripcion'], ['liga', 'en_juego']]);
  expect(await competitions.drifted(Date.now() + 1)).toEqual([]);
});
