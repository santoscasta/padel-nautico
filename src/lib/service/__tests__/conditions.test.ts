import { expect, it } from 'vitest';
import { addDays, dayOf } from '@/lib/domain/time';
import * as matches from '@/lib/service/matches';
import { demoStore } from '@/lib/demo/seed';
import { demoId } from '@/lib/demo/ids';

it('guarda las condiciones nuevas y conserva a quien ya no encaja', async () => {
  const store = await demoStore();
  const deps = { store, now: Date.now, adminEmails: [] };
  const day = addDays(dayOf(Date.now()), 2);
  const found = (await store.listForMember(demoId(2))).find((m) => m.day === day && m.time === '10:30');
  if (!found) throw new Error('Falta el partido de muestra.');
  const edit = (input: matches.ConditionsInput, who = 2) => matches.editConditions(deps, demoId(who), found.id, input);

  await edit({ range: 'parecido', kind: 'masculino', friendly: true });
  const saved = await store.getMatch(found.id);
  expect(saved).toMatchObject({ kind: 'masculino', friendly: true, players: found.players });
  expect(saved?.range).not.toEqual(found.range);

  await edit({ range: null, kind: null, friendly: false });
  expect(await store.getMatch(found.id)).toMatchObject({ kind: 'masculino', friendly: false, range: saved?.range });

  await expect(edit({ range: null, kind: 'femenino', friendly: false })).rejects.toThrow('de ese tipo');
  await expect(edit({ range: null, kind: null, friendly: true }, 9)).rejects.toThrow('quien organiza');
  await expect(edit({ range: null, kind: null, friendly: true }, 1)).rejects.toThrow();
});
