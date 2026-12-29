/** Generar y publicar los cruces. */
import { addDays, dayOf } from '../time';
import { endOf, membersOf, need, notice, pairById, step } from './base';
import { bracketOrder, bracketSize, intoGroups, mondayFrom, roundDeadline, roundRobin, seeding } from './draw';
import { resolve, settle } from './settle';
import type { CompetitionState, Ctx, Elos, Fixture, Notice, Pair, Step } from './types';

const MIN_PAIRS = 4;

type Spot = Pick<Fixture, 'round' | 'group' | 'position' | 'home' | 'away' | 'status'>;

function blank(s: CompetitionState, spot: Spot, at: number): Fixture {
  const { id, startsOn, roundWeeks } = s.competition;
  const group = spot.group === null ? '' : `-g${spot.group + 1}`;
  return {
    ...spot,
    id: `${id}${group}-r${spot.round}-${spot.position + 1}`,
    bye: false,
    deadline: roundDeadline(startsOn, spot.round, roundWeeks),
    extensions: 0, since: at, matchId: null, matchAt: null, reported: false,
    firstProposer: null, remindedFor: null, decideBy: null, result: null,
  };
}

function leagueFixtures(s: CompetitionState, groups: ReadonlyArray<ReadonlyArray<Pair>>, at: number) {
  return groups.flatMap((pairs, group) => roundRobin(pairs.map((p) => p.id)).flatMap((round, r) =>
    round.map(([home, away], position) =>
      blank(s, { round: r + 1, group, position, home, away, status: 'sin_fecha' }, at))));
}

function bracketFixtures(s: CompetitionState, seeded: ReadonlyArray<Pair>, at: number): ReadonlyArray<Fixture> {
  const size = bracketSize(seeded.length);
  const slots = bracketOrder(size).map((seed) => seeded[seed - 1]?.id ?? null);
  return Array.from({ length: Math.log2(size) }, (_, r) =>
    Array.from({ length: size / 2 ** (r + 1) }, (__, position) => blank(s, {
      round: r + 1, group: null, position,
      home: r === 0 ? slots[position * 2] : null,
      away: r === 0 ? slots[position * 2 + 1] : null,
      status: r === 0 ? 'sin_fecha' : 'futuro',
    }, at))).flat();
}

/** Exentos: pasan la primera ronda las de más nivel. */
function withByes(s: CompetitionState, at: number): CompetitionState {
  return s.fixtures
    .filter((f) => f.round === 1 && (f.home === null || f.away === null))
    .reduce((state, f) => resolve(
      { ...state, fixtures: state.fixtures.map((x) => (x.id === f.id ? { ...x, bye: true } : x)) },
      { ...f, bye: true }, f.home ?? f.away, at,
    ).state, s);
}

/** Cómo quedarían los cruces si se publicaran ahora. No cambia nada. */
export function previewDraw(s: CompetitionState, elos: Elos, ctx: Ctx): CompetitionState {
  const enrolled = s.pairs.filter((p) => p.status === 'inscrita');
  need(s.competition.status === 'inscripcion', 'Los cruces ya están publicados.');
  need(enrolled.length >= MIN_PAIRS, 'Hacen falta al menos 4 parejas.');
  const seeded = seeding(enrolled, elos);
  const groups = s.competition.format === 'liga' ? intoGroups(seeded) : [];
  const today = dayOf(ctx.now);
  const startsOn = today > s.competition.startsOn ? mondayFrom(addDays(today, 1)) : s.competition.startsOn;
  const pairs = s.pairs.map((p): Pair => {
    if (p.status === 'propuesta') return { ...p, status: 'retirada', inviteCode: null, retiredAt: ctx.now };
    const seed = seeded.findIndex((x) => x.id === p.id);
    if (seed < 0) return p;
    const group = groups.findIndex((g) => g.some((x) => x.id === p.id));
    return { ...p, seed: seed + 1, group: group < 0 ? null : group };
  });
  const base: CompetitionState = {
    competition: {
      ...s.competition, startsOn, status: 'en_juego', publishedAt: ctx.now, drawSeeds: groups.map(() => null),
    },
    pairs,
    fixtures: [],
  };
  const ordered = seeded.map((p) => pairById(base, p.id) as Pair);
  const fixtures = s.competition.format === 'liga'
    ? leagueFixtures(base, groups.map((g) => g.map((p) => pairById(base, p.id) as Pair)), ctx.now)
    : bracketFixtures(base, ordered, ctx.now);
  return settle(withByes({ ...base, fixtures }, ctx.now), ctx.now).state;
}

export function publishDraw(s: CompetitionState, elos: Elos, actor: string, ctx: Ctx): Step {
  need(s.competition.status !== 'inscripcion' || ctx.now >= endOf(s.competition.closesOn),
    'La inscripción todavía está abierta.');
  const state = previewDraw(s, elos, ctx);
  const notices: ReadonlyArray<Notice> = state.pairs.filter((p) => p.seed !== null).flatMap((p) => {
    const first = state.fixtures.find((f) => f.status === 'sin_fecha' && (f.home === p.id || f.away === p.id));
    return notice(state, 'cruces_publicados', membersOf(state, [p.id]),
      { pairId: p.id, fixtureId: first?.id ?? null, deadline: first?.deadline ?? null }, actor);
  });
  return step(state, notices);
}
