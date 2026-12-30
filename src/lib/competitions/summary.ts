/** Resúmenes de una línea: la lista, la fila de Partidos y lo pendiente de cada persona. */
import { winnersLine } from '@/lib/domain/competition/notice-text';
import { dateText, roundName, whenText } from '@/lib/domain/competition/names';
import type { CompetitionState, FixtureStatus } from '@/lib/domain/competition/types';
import { isPlayer, type Match } from '@/lib/domain/match';
import { isInFixture } from '@/lib/domain/fixture-match';
import { dayLong, startOf, type Clock, type Day } from '@/lib/domain/time';
import { endOf } from '@/lib/domain/competition/base';
import { shortName } from '@/lib/service/deps';
import type { People } from '@/lib/view/match-view';
import { currentFixture, currentRound, isClosed, pairsWith, proposalsFor } from './view';

export const FORMAT_TEXT = { liga: 'Liga', torneo: 'Torneo' } as const;
export type Section = 'abierta' | 'en_juego' | 'terminada';
export type Card = Readonly<{ id: string; name: string; format: string; line: string; pairs: string; mine: boolean }>;

/** Con la inscripción cerrada y sin publicar los cruces, ya no está abierta: va con las que están en juego. */
export function sectionOf(s: CompetitionState, now: number): Section {
  const { status } = s.competition;
  if (status === 'inscripcion') return isClosed(s, now) ? 'en_juego' : 'abierta';
  return status === 'en_juego' ? 'en_juego' : 'terminada';
}

export const winnersText = (s: CompetitionState, people: People): string =>
  winnersLine(s, s.competition.winners, (m) => shortName(people.get(m))) || 'Sin ganador.';

/** «Inscripción hasta el 12 de marzo» */
export function statusLine(s: CompetitionState, now: number, people: People = new Map()): string {
  const { status, closesOn } = s.competition;
  switch (status) {
    case 'inscripcion': return isClosed(s, now) ? 'Inscripción cerrada. Faltan los cruces.' : `Inscripción hasta el ${dateText(closesOn)}`;
    case 'en_juego': return `En juego: ${roundName(s, currentRound(s)).toLowerCase()}`;
    case 'terminada': return winnersText(s, people);
    case 'cancelada': return 'Cancelada';
  }
}

export function cardOf(s: CompetitionState, now: number, people: People, me: string): Card {
  const { id, name, format, maxPairs, status } = s.competition;
  const enrolled = status === 'inscripcion' ? pairsWith(s, 'inscrita') : s.pairs.filter((p) => p.seed !== null);
  return {
    id, name, format: FORMAT_TEXT[format], line: statusLine(s, now, people),
    pairs: status === 'inscripcion' ? `${enrolled.length} de ${maxPairs} parejas` : `${enrolled.length} parejas`,
    mine: enrolled.some((p) => p.players.includes(me)),
  };
}

/** `live`: hay algo abierto o en juego. */
export type Entry = Readonly<{ href: string; text: string; live: boolean }>;

/** La fila de Partidos: una sola, aunque haya varias. Sin ninguna, lleva igualmente a la lista. */
export function entryOf(states: ReadonlyArray<CompetitionState>, now: number): Entry {
  const open = states.filter((s) => sectionOf(s, now) === 'abierta')
    .toSorted((a, b) => a.competition.closesOn.localeCompare(b.competition.closesOn));
  const live = [...open, ...states.filter((s) => sectionOf(s, now) === 'en_juego')];
  const [first] = live;
  if (!first) return { href: '/app/competiciones', text: 'Torneos y liga', live: false };
  const more = live.length > 1 ? ` · y ${live.length - 1} más` : '';
  return {
    href: live.length > 1 ? '/app/competiciones' : `/app/competiciones/${first.competition.id}`,
    text: `${first.competition.name} · ${statusLine(first, now)}${more}`,
    live: true,
  };
}

/** `until`: cuándo deja de tener sentido. `answer`: alguien espera la respuesta. `match`: el día y la hora propuestos. */
export type FixtureTask = Readonly<{
  id: string; href: string; text: string; title: string; until: number; answer: boolean;
  match: Readonly<{ day: Day; time: Clock; name: string }> | null;
}>;

/** Fechas propuestas sin contestar y, por competición, el cruce que toca ahora si no tiene fecha. */
export function tasksOf(states: ReadonlyArray<CompetitionState>, matches: ReadonlyArray<Match>, me: string): ReadonlyArray<FixtureTask> {
  return states.flatMap((s): ReadonlyArray<FixtureTask> => {
    const { id, name } = s.competition;
    const answers = s.fixtures.flatMap((f): ReadonlyArray<FixtureTask> => {
      const m = f.status === 'con_fecha' ? matches.find((x) => x.id === f.matchId) : undefined;
      if (!m || m.status !== 'programado' || isPlayer(m, me) || !isInFixture(m, me)) return [];
      return [{
        id: f.id, href: `/app/partidos/${m.id}`, text: 'Contesta a la fecha propuesta', title: `${name} · propuesta: ${whenText(f.matchAt ?? 0)}`,
        until: startOf(m), answer: true, match: { day: m.day, time: m.time, name },
      }];
    });
    const f = currentFixture(s, me);
    return f?.status === 'sin_fecha'
      ? [...answers, { id: f.id, href: `/app/competiciones/${id}`, text: 'Pon fecha a tu cruce', title: `${name} · hasta el ${dayLong(f.deadline)}`, until: endOf(f.deadline), answer: false, match: null }]
      : answers;
  });
}

/** Propuestas de pareja sin contestar, mientras siga abierta la inscripción. */
export const proposalTasks = (
  states: ReadonlyArray<CompetitionState>, now: number, me: string, muted: ReadonlyArray<string>,
): ReadonlyArray<FixtureTask> =>
  states.filter((s) => !isClosed(s, now)).flatMap((s) => proposalsFor(s, new Map(), me, muted).map(({ pairId }) => ({
    id: pairId, href: `/app/competiciones/${s.competition.id}`, text: 'Te proponen jugar en pareja', title: `${s.competition.name} · hasta el ${dateText(s.competition.closesOn)}`,
    until: endOf(s.competition.closesOn), answer: true, match: null,
  })));

const FIXTURE_STATE: Partial<Record<FixtureStatus, string>> = {
  sin_fecha: 'sin fecha', con_fecha: 'con fecha', por_decidir: 'lo decide un administrador',
};
/** «Tu cruce: ronda 4, con fecha». Quien ya no tiene cruce por jugar ve cómo va la competición. */
export function myLine(s: CompetitionState, me: string, now: number): string {
  const f = s.competition.status === 'en_juego' ? currentFixture(s, me) : null;
  const state = f && FIXTURE_STATE[f.status];
  return f && state ? `Tu cruce: ${roundName(s, f.round).toLowerCase()}, ${state}` : statusLine(s, now);
}

/** Las competiciones sin acabar en las que está dentro, para volver a ellas aunque no haya nada pendiente. */
export const enrolledIn = (states: ReadonlyArray<CompetitionState>, me: string): ReadonlyArray<CompetitionState> =>
  states.filter((s) => s.pairs.some((p) => p.players.includes(me) && (p.status === 'inscrita' || p.status === 'reserva')));

/** Cuántas cosas esperan a un administrador: cruces por decidir e inscripciones cerradas sin publicar. */
export const pendingWork = (states: ReadonlyArray<CompetitionState>, now: number): number =>
  states.reduce((n, s) => n + (s.competition.status === 'inscripcion' ? Number(isClosed(s, now))
    : s.fixtures.filter((f) => f.status === 'por_decidir').length), 0);
