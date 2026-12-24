/** Semanas anteriores del club inventado: un torneo terminado, otro en semifinales y una liga a medias. */
import { pairById, playersOf } from '@/lib/domain/competition/base';
import type { CompetitionState, Fixture, Format } from '@/lib/domain/competition/types';
import type { SetScore } from '@/lib/domain/score';
import { addDays, dayOf, instant } from '@/lib/domain/time';
import * as admin from '@/lib/service/competition-admin';
import * as dates from '@/lib/service/fixtures';
import * as matches from '@/lib/service/matches';
import { ADMIN, enroll, mondayAfter, type Clocked } from './competitions';

const MARTA = 1;
const TIMES = ['18:00', '19:30'] as const;
const PAIRS = [[1, 3], [4, 7], [2, 12], [6, 11], [13, 14], [15, 16], [17, 18], [5, 8], [10, 9], [19, 20]] as const;
const CUP_PAIRS = 8;
/** Resultados vistos desde quien gana. */
const SCORES: ReadonlyArray<ReadonlyArray<SetScore>> = [
  [{ a: 6, b: 3 }, { a: 6, b: 4 }], [{ a: 4, b: 6 }, { a: 6, b: 2 }, { a: 6, b: 3 }], [{ a: 7, b: 5 }, { a: 6, b: 4 }],
];
const flip = ({ a, b }: SetScore): SetScore => ({ a: b, b: a });

type Plan = Readonly<{ format: Format; name: string; created: number; count: number }>;
type Pick = (f: Fixture, s: CompetitionState) => boolean;
/** `only`: los demás se quedan sin fecha. `missed`: se quedó en jugarlo y no se jugó; decide un administrador. */
type Options = Readonly<{ only?: Pick; missed?: Pick }>;

/** Se crea, se apuntan las parejas y se publica tres días después. */
async function start(clock: Clocked, { format, name, created, count }: Plan): Promise<string> {
  const { deps, person, goTo } = clock;
  const today = dayOf(Date.now());
  const at = (n: number) => goTo(instant(addDays(today, n), '10:00'));
  at(created);
  const closesOn = addDays(today, created + 2);
  const { competition } = await admin.createCompetition(deps, person(ADMIN), {
    format, name, kind: 'todos', closesOn, startsOn: mondayAfter(addDays(closesOn, 1)), roundWeeks: 1,
  });
  for (const pair of PAIRS.slice(0, count)) await enroll(clock, competition.id, pair);
  at(created + 3);
  await admin.publish(deps, person(ADMIN), competition.id);
  return competition.id;
}

async function read({ deps }: Clocked, id: string): Promise<CompetitionState> {
  const state = await deps.store.competitions.get(id);
  if (!state) throw new Error('Falta una competición de la muestra.');
  return state;
}

/** Juega en un día los cruces de una ronda: fecha por la mañana y resultado por la noche. Marta gana los suyos. */
async function play(clock: Clocked, id: string, round: number, offset: number, { only = () => true, missed = () => false }: Options = {}): Promise<void> {
  const { deps, person, goTo } = clock;
  const day = addDays(dayOf(Date.now()), offset);
  const state = await read(clock, id);
  const list = state.fixtures.filter((f) => f.round === round && f.status === 'sin_fecha' && only(f, state));
  goTo(instant(day, '09:00'));
  const dated = [];
  for (const [i, f] of list.entries()) {
    const four = playersOf(state, f);
    const match = await dates.proposeDate(deps, four[0], id, f.id, { day, time: TIMES[i % TIMES.length] });
    for (const p of four.slice(1)) await dates.acceptDate(deps, p, match.id);
    dated.push({ f, four, match });
  }
  goTo(instant(day, '21:30'));
  for (const [i, { f, four, match }] of dated.entries()) {
    if (missed(f, state)) {
      await dates.reportNotPlayed(deps, four[0], match.id);
      continue;
    }
    const homeWins = pairById(state, f.home)?.players.includes(person(MARTA))
      || (!pairById(state, f.away)?.players.includes(person(MARTA)) && (i + round) % 3 !== 0);
    const score = SCORES[(i + round) % SCORES.length];
    await matches.proposeResult(deps, four[0], match.id,
      { a: [four[0], four[1]], b: [four[2], four[3]] }, homeWins ? score : score.map(flip));
    await matches.answerResult(deps, four[2], match.id, 'confirmar');
  }
}

export async function seedHistory(clock: Clocked): Promise<void> {
  const { person } = clock;
  const autumn = await start(clock, { format: 'torneo', name: 'Torneo de otoño', created: -45, count: CUP_PAIRS });
  for (const [round, day] of [[1, -40], [2, -37], [3, -34]] as const) await play(clock, autumn, round, day);

  const league = await start(clock, { format: 'liga', name: 'Liga de invierno', created: -29, count: PAIRS.length });
  await play(clock, league, 1, -20);
  await play(clock, league, 2, -13);
  const cup = await start(clock, { format: 'torneo', name: 'Copa de Navidad', created: -14, count: CUP_PAIRS });
  await play(clock, cup, 1, -8);
  const without = (...who: ReadonlyArray<number>): Pick => (f, s) => !who.some((n) => playersOf(s, f).includes(person(n)));
  await play(clock, cup, 2, -7, { only: without(MARTA) });
  const state = await read(clock, league);
  const undecided = state.fixtures.find((f) => f.round === 3 && without(MARTA, ADMIN)(f, state));
  await play(clock, league, 3, -6, { missed: (f) => f.id === undecided?.id });
}
