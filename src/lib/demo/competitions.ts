/** Lo próximo de torneos y liga en el club inventado: fechas propuestas y un torneo con la inscripción abierta. */
import { pairById, playersOf } from '@/lib/domain/competition/base';
import { addDays, dayOf, weekdayOf, type Day } from '@/lib/domain/time';
import { settleCompetitions } from '@/lib/service/competitions';
import * as admin from '@/lib/service/competition-admin';
import type { Deps } from '@/lib/service/deps';
import * as dates from '@/lib/service/fixtures';
import * as pairs from '@/lib/service/pairs';

export const mondayAfter = (day: Day): Day => {
  const next = addDays(day, 1);
  return weekdayOf(next) === 'lunes' ? next : mondayAfter(next);
};

export type Clocked = Readonly<{ deps: Deps; person: (n: number) => string; goTo: (ms: number) => void }>;
export const ADMIN = 4;

export async function enroll({ deps, person }: Clocked, id: string, [first, second]: readonly [number, number]): Promise<void> {
  const code = (await pairs.inviteByLink(deps, person(first), id)).pairs.at(-1)?.inviteCode ?? '';
  await pairs.joinByLink(deps, person(second), id, code);
}

const MARTA = 1;

async function isFree({ deps }: Clocked, ids: ReadonlyArray<string>, day: Day): Promise<boolean> {
  const all = await Promise.all(ids.map((id) => deps.store.listForMember(id)));
  return all.every((list) => list.every((m) => m.day !== day));
}

/** Un rival de Marta le propone fecha en la liga: así se ve cómo se contesta. */
async function proposeToMarta(clock: Clocked, today: Day): Promise<void> {
  const { deps, person } = clock;
  const league = (await deps.store.competitions.list(['en_juego'], 9)).find((s) => s.competition.format === 'liga');
  const f = league?.fixtures.find((x) => x.status === 'sin_fecha' && playersOf(league, x).includes(person(MARTA)));
  if (!league || !f) return;
  const four = playersOf(league, f);
  const rival = pairById(league, f.home)?.players.includes(person(MARTA)) ? four[2] : four[0];
  for (const n of [2, 3, 4, 5, 6, 7]) {
    const day = addDays(today, n);
    if (day > f.deadline || !(await isFree(clock, four, day))) continue;
    await dates.proposeDate(deps, rival, league.competition.id, f.id, { day, time: '19:30' });
    return;
  }
}

export async function seedCompetitions(clock: Clocked): Promise<void> {
  const { deps, person } = clock;
  const today = dayOf(deps.now());
  await settleCompetitions(deps);
  await proposeToMarta(clock, today);

  const closesOn = addDays(today, 9);
  const cup = await admin.createCompetition(deps, person(ADMIN), {
    format: 'torneo', name: 'Torneo de primavera', kind: 'todos', closesOn, startsOn: mondayAfter(addDays(closesOn, 1)),
  });
  for (const pair of [[5, 8], [6, 12]] as const) await enroll(clock, cup.competition.id, pair);
  await deps.store.social.addCompanions(person(2), [person(1)]);
  await pairs.proposePair(deps, person(2), cup.competition.id, person(1));
}
