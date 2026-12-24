/** Torneos y liga de muestra para el club inventado: una liga en juego y un torneo con la inscripción abierta. */
import { addDays, DAY_MS, dayOf, instant, weekdayOf, type Day } from '@/lib/domain/time';
import { settleCompetitions } from '@/lib/service/competitions';
import * as admin from '@/lib/service/competition-admin';
import type { Deps } from '@/lib/service/deps';
import * as pairs from '@/lib/service/pairs';

const mondayAfter = (day: Day): Day => {
  const next = addDays(day, 1);
  return weekdayOf(next) === 'lunes' ? next : mondayAfter(next);
};

type Clocked = Readonly<{ deps: Deps; person: (n: number) => string; goTo: (ms: number) => void }>;
const LEAGUE_PAIRS = [[1, 3], [4, 7], [2, 12], [6, 11], [10, 9]] as const;
const ADMIN = 4;

async function enroll({ deps, person }: Clocked, id: string, [first, second]: readonly [number, number]): Promise<void> {
  const code = (await pairs.inviteByLink(deps, person(first), id)).pairs.at(-1)?.inviteCode ?? '';
  await pairs.joinByLink(deps, person(second), id, code);
}

/** La liga se crea «hace unos días» para poder publicarla ya. Deja el reloj como estaba. */
export async function seedCompetitions(clock: Clocked): Promise<void> {
  const { deps, person, goTo } = clock;
  const now = deps.now();
  const today = dayOf(now);
  goTo(now - 4 * DAY_MS);
  const league = await admin.createCompetition(deps, person(ADMIN), {
    format: 'liga', name: 'Liga de muestra', kind: 'todos', closesOn: addDays(today, -2), startsOn: mondayAfter(addDays(today, -1)), roundWeeks: 1,
  });
  for (const pair of LEAGUE_PAIRS) await enroll(clock, league.competition.id, pair);
  goTo(instant(addDays(today, -1), '10:00'));
  await admin.publish(deps, person(ADMIN), league.competition.id);
  goTo(now);
  await settleCompetitions(deps);

  const closesOn = addDays(today, 9);
  const cup = await admin.createCompetition(deps, person(ADMIN), {
    format: 'torneo', name: 'Torneo de muestra', kind: 'todos', closesOn, startsOn: mondayAfter(addDays(closesOn, 1)),
  });
  for (const pair of [[5, 8], [6, 12]] as const) await enroll(clock, cup.competition.id, pair);
  await deps.store.social.addCompanions(person(2), [person(1)]);
  await pairs.proposePair(deps, person(2), cup.competition.id, person(1));
}
