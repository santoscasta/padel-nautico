/**
 * Lo que una pantalla puede enseñar de una competición. Aquí se decide qué ve cada quien: el día, la hora y el partido
 * de un cruce pendiente solo salen del servidor para los cuatro que lo juegan y para los administradores.
 */
import { endOf, isOpen, pairById, playersOf } from '@/lib/domain/competition/base';
import { groupName, pairText, roundCount, roundName, whenText } from '@/lib/domain/competition/names';
import { standings } from '@/lib/domain/competition/standings';
import type { CompetitionState, Fixture, Pair } from '@/lib/domain/competition/types';
import { TEXT_PLAYS } from '@/lib/domain/competition/fixtures';
import { fixtureIds } from '@/lib/domain/fixture-match';
import { isPlayer, type Match } from '@/lib/domain/match';
import { scoreText } from '@/lib/domain/score';
import { capital, dayLong } from '@/lib/domain/time';
import { shortName } from '@/lib/service/deps';
import type { People } from '@/lib/view/match-view';

export type Viewer = Readonly<{ id: string; isAdmin: boolean }>;
export type PairLine = Readonly<{ id: string; names: readonly [string, string]; mine: boolean; retired: boolean }>;
export type SideView = Readonly<{ pair: PairLine | null; text: string; won: boolean }>;
/** A quién se espera para dar la fecha por buena: a quien mira, a otros o a nadie. */
export type DateView = Readonly<{
  matchId: string; when: string; answer: 'tuya' | 'otros' | 'completa';
  /** En qué punto está la fecha. */
  text: string;
  /** Quién más falta por contestar. */
  missing: string | null;
}>;
export type FixtureView = Readonly<{
  id: string;
  round: number;
  roundName: string;
  group: string | null;
  sides: readonly [SideView, SideView];
  /** Resultado, o en qué punto está. */
  state: string;
  done: boolean;
  bye: boolean;
  /** Aún no se conocen los dos rivales. */
  future: boolean;
  /** Último día para jugarlo; nada si ya pasó o se jugó, lo decide un administrador o la competición no sigue. */
  due: string | null;
  mine: boolean;
  /** Quien mira puede proponer fecha. */
  canPropose: boolean;
  /** Solo para los cuatro y los administradores. */
  date: DateView | null;
  /** Cómo se llama a quien gana este cruce si es la final de un torneo. */
  champions: string | null;
}>;
export type RowView = Readonly<{
  pair: PairLine; position: number; played: number; won: number; drawn: number; lost: number;
  sets: string; games: string; points: number; byDraw: boolean;
}>;
export type TableView = Readonly<{ name: string | null; rows: ReadonlyArray<RowView> }>;
export type RoundView = Readonly<{ round: number; name: string; fixtures: ReadonlyArray<FixtureView> }>;
export type MyPair = Readonly<{ id: string; status: 'esperando' | 'enlace' | 'inscrita' | 'reserva'; text: string; code: string | null }>;

export const isClosed = (s: CompetitionState, now: number): boolean => now >= endOf(s.competition.closesOn);

export function pairLine(p: Pair, people: People, me: string): PairLine {
  const [first, second] = p.players;
  const name = (id: string | null) => (id ? shortName(people.get(id)) : 'Por confirmar');
  return { id: p.id, names: [name(first), name(second)], mine: p.players.includes(me), retired: p.status === 'retirada' };
}

function sideOf(s: CompetitionState, f: Fixture, pairId: string | null, people: People, me: string): SideView {
  const pair = pairById(s, pairId);
  if (!pair) return { pair: null, text: f.bye ? 'Descansa' : 'Por decidir', won: false };
  return { pair: pairLine(pair, people, me), text: '', won: f.result?.winner === pairId };
}

function stateOf(f: Fixture): string {
  if (f.bye) return 'Pasa sin jugar';
  switch (f.status) {
    case 'futuro': return 'Por decidir';
    case 'sin_fecha': return 'Sin fecha';
    case 'con_fecha': return f.reported ? 'Resultado por confirmar' : 'Con fecha';
    case 'por_decidir': return 'Decide un administrador';
    case 'jugado': return scoreText(f.result?.sets ?? []);
    case 'decidido': return f.result?.winner ? 'Gana sin jugar' : 'Sin jugar';
  }
}

function dueOf(s: CompetitionState, f: Fixture, now: number): string | null {
  const toPlay = f.status === 'sin_fecha' || (f.status === 'con_fecha' && !f.reported);
  return toPlay && s.competition.status === 'en_juego' && now < endOf(f.deadline) ? dayLong(f.deadline) : null;
}

const sentence = (text: string): string => (text.endsWith('.') ? text : `${text}.`);

function missingText(ids: ReadonlyArray<string>, people: People, alsoMe: boolean): string | null {
  if (ids.length === 0) return null;
  const verb = ids.length === 1 ? 'falta' : 'faltan';
  return sentence(`${alsoMe ? `También ${verb}` : capital(verb)} por contestar ${pairText(ids.map((id) => shortName(people.get(id))))}`);
}

function dateText({ reported }: Fixture, match: Match | undefined, answer: DateView['answer'], mine: boolean): string {
  if (reported) return 'Resultado por confirmar';
  if (answer === 'tuya') return 'Pendiente de tu respuesta';
  if (answer === 'otros') return mine ? 'Pendiente de respuesta de los demás' : 'Pendiente de respuesta';
  return match?.status === 'por_resultado' ? 'Falta el resultado' : 'Fecha confirmada';
}

/** Está confirmada cuando han entrado los cuatro. Quien no lo juega ni administra no recibe nada de esto. */
function dateOf(f: Fixture, mine: boolean, { people, viewer, matches }: Sources): DateView | null {
  if (!(mine || viewer.isAdmin) || f.status !== 'con_fecha' || f.matchId === null || f.matchAt === null) return null;
  const match = matches.get(f.matchId);
  const waiting = match ? fixtureIds(match).filter((id) => !isPlayer(match, id)) : [];
  const isMyTurn = match?.status === 'programado' && waiting.includes(viewer.id);
  const answer = isMyTurn ? 'tuya' : match && waiting.length === 0 ? 'completa' : 'otros';
  return {
    matchId: f.matchId, when: whenText(f.matchAt), answer, text: dateText(f, match, answer, mine),
    missing: missingText(waiting.filter((id) => id !== viewer.id), people, isMyTurn),
  };
}

const isFinal = (s: CompetitionState, f: Fixture): boolean => s.competition.format === 'torneo' && f.round === roundCount(s);

type Sources = Readonly<{ people: People; viewer: Viewer; matches: ReadonlyMap<string, Match>; now: number }>;

export function fixtureView(s: CompetitionState, f: Fixture, sources: Sources): FixtureView {
  const { people, viewer, now } = sources;
  const mine = playersOf(s, f).includes(viewer.id);
  return {
    id: f.id, round: f.round, roundName: roundName(s, f.round), group: groupLabel(s, f.group),
    sides: [sideOf(s, f, f.home, people, viewer.id), sideOf(s, f, f.away, people, viewer.id)],
    state: stateOf(f), done: !isOpen(f), bye: f.bye, future: f.status === 'futuro', due: dueOf(s, f, now), mine,
    canPropose: mine && s.competition.status === 'en_juego' && f.status === 'sin_fecha',
    date: dateOf(f, mine, sources),
    champions: isFinal(s, f) ? (s.competition.kind === 'femenino' ? 'Campeonas' : 'Campeones') : null,
  };
}

const groupsOf = (s: CompetitionState): ReadonlyArray<number> =>
  [...new Set(s.pairs.flatMap((p) => (p.group === null ? [] : [p.group])))].toSorted((a, b) => a - b);
const groupLabel = (s: CompetitionState, group: number | null): string | null =>
  (group === null || groupsOf(s).length < 2 ? null : groupName(group));

export function tablesOf(s: CompetitionState, people: People, me: string): ReadonlyArray<TableView> {
  return groupsOf(s).map((group) => ({
    name: groupLabel(s, group),
    rows: standings(s, group).flatMap((r) => {
      const pair = pairById(s, r.pairId);
      return pair ? [{
        pair: pairLine(pair, people, me), position: r.position, played: r.played, won: r.won, drawn: r.drawn, lost: r.lost,
        sets: `${r.setsFor}-${r.setsAgainst}`, games: `${r.gamesFor}-${r.gamesAgainst}`, points: r.points, byDraw: r.byDraw,
      }] : [];
    }),
  }));
}

/** En la liga, quien juega ve primero la tabla de su grupo; las demás, detrás de los cruces. */
export function ownTablesFirst(tables: ReadonlyArray<TableView>): Readonly<{ first: ReadonlyArray<TableView>; rest: ReadonlyArray<TableView> }> {
  const own = tables.filter((t) => t.rows.some((r) => r.pair.mine));
  return own.length > 0 ? { first: own, rest: tables.filter((t) => !own.includes(t)) } : { first: tables, rest: [] };
}

export function roundsOf(s: CompetitionState, sources: Sources): ReadonlyArray<RoundView> {
  return Array.from({ length: roundCount(s) }, (_, i) => ({
    round: i + 1, name: roundName(s, i + 1),
    fixtures: s.fixtures.filter((f) => f.round === i + 1)
      .toSorted((a, b) => (a.group ?? 0) - (b.group ?? 0) || a.position - b.position)
      .map((f) => fixtureView(s, f, sources)),
  }));
}

/** El primer cruce sin acabar de quien mira: el de límite más cercano. */
export function currentFixture(s: CompetitionState, me: string): Fixture | null {
  if (s.competition.status !== 'en_juego') return null;
  return s.fixtures.filter((f) => isOpen(f) && f.status !== 'futuro' && playersOf(s, f).includes(me))
    .toSorted((a, b) => a.deadline.localeCompare(b.deadline) || a.round - b.round)[0] ?? null;
}

/** La primera ronda con algo pendiente; si no queda nada, la última. */
export const currentRound = (s: CompetitionState): number =>
  Math.min(roundCount(s), ...s.fixtures.filter(isOpen).map((f) => f.round));

/** «Ronda en curso · 3» o «Ronda en curso · Semifinales» */
export const currentRoundText = (s: CompetitionState): string =>
  `Ronda en curso · ${roundName(s, currentRound(s)).replace(/^Ronda /, '')}`;

const SEE_ROUND: Readonly<Record<string, string>> = {
  Final: 'Ver la final', Semifinales: 'Ver las semifinales', Cuartos: 'Ver los cuartos', Octavos: 'Ver los octavos',
};
export const seeRoundText = (name: string): string => SEE_ROUND[name] ?? `Ver la ${name.toLowerCase()}`;
export const roundHref = (id: string, round: number): string => `/app/competiciones/${id}?ronda=${round}#cruces`;

const byAcceptance = (a: Pair, b: Pair): number => (a.acceptedAt ?? 0) - (b.acceptedAt ?? 0);
export const pairsWith = (s: CompetitionState, status: Pair['status']): ReadonlyArray<Pair> =>
  s.pairs.filter((p) => p.status === status).toSorted(byAcceptance);

export function myPair(s: CompetitionState, people: People, me: string): MyPair | null {
  const own = s.pairs.find((p) => p.players.includes(me) && (p.status === 'inscrita' || p.status === 'reserva'))
    ?? s.pairs.find((p) => p.status === 'propuesta' && p.proposedBy === me);
  if (!own) return null;
  if (own.status === 'inscrita') return { id: own.id, status: 'inscrita', text: 'Estáis inscritos.', code: null };
  if (own.status === 'reserva') {
    const place = pairsWith(s, 'reserva').findIndex((p) => p.id === own.id) + 1;
    return { id: own.id, status: 'reserva', text: `Sois la ${place}.ª pareja en reserva.`, code: null };
  }
  const partner = own.players[1];
  return partner
    ? { id: own.id, status: 'esperando', text: `Esperando a que ${shortName(people.get(partner))} acepte.`, code: null }
    : { id: own.id, status: 'enlace', text: 'Esperando a que alguien acepte tu enlace.', code: own.inviteCode };
}

/** Propuestas que quien mira puede aceptar. Las de personas silenciadas no se enseñan. */
export function proposalsFor(
  s: CompetitionState, people: People, me: string, muted: ReadonlyArray<string> = [],
): ReadonlyArray<Readonly<{ pairId: string; by: string }>> {
  if (s.competition.status !== 'inscripcion') return [];
  return s.pairs.filter((p) => p.status === 'propuesta' && p.players[1] === me && !muted.includes(p.proposedBy))
    .map((p) => ({ pairId: p.id, by: shortName(people.get(p.proposedBy)) }));
}

/** Qué pasa con lo que has recibido si buscas otra pareja (`proposePair` y `seal`, en register.ts). */
export function otherPairText(by: ReadonlyArray<string>): string {
  const start = 'Mirar no envía ni descarta nada. Si propones a otra persona o envías un enlace,';
  return by.length === 1
    ? `${start} la propuesta de ${by[0]} se mantiene, pero para aceptarla tendrás que cancelar antes la tuya. Si alguien acepta la tuya, la que has recibido se descarta.`
    : `${start} las propuestas que has recibido se mantienen, pero para aceptar una tendrás que cancelar antes la tuya. Si alguien acepta la tuya, las que has recibido se descartan.`;
}

export type DecisionView = Readonly<{ fixture: FixtureView; blocked: string | null; options: ReadonlyArray<PairLine>; decideBy: number | null }>;

/** Cruces que esperan a un administrador. Quien juega el cruce no lo decide. */
export function decisionsOf(s: CompetitionState, sources: Sources): ReadonlyArray<DecisionView> {
  if (s.competition.status !== 'en_juego') return [];
  return s.fixtures.filter((f) => f.status === 'por_decidir').map((f) => {
    const fixture = fixtureView(s, f, sources);
    return {
      fixture, blocked: fixture.mine ? TEXT_PLAYS : null, decideBy: f.decideBy,
      options: fixture.sides.flatMap(({ pair }) => (pair && !pair.retired ? [pair] : [])),
    };
  });
}

/** Personas cuyo nombre hace falta para pintar la competición. */
export const memberIds = (s: CompetitionState): ReadonlyArray<string> =>
  [...new Set(s.pairs.flatMap((p) => p.players).filter((id): id is string => id !== null))];
