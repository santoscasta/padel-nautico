/** Lo que una pantalla puede enseñar de un partido. Aquí se decide qué nombre ve cada quien. */
import { formatLevel, isProvisional } from '@/lib/domain/level';
import {
  isFull, isPlayer, kindText, rangeText, SEATS, seatGender, slotAt, statusTag,
  type CourtState, type Match, type MatchStatus, type Seat, type StatusTag, type Visibility,
} from '@/lib/domain/match';
import { heldUntil, waiterOf } from '@/lib/domain/waitlist';
import { MATCH_MINUTES, plusMinutes } from '@/lib/domain/time';
import { fullName, shortName } from '@/lib/service/deps';
import type { Member } from '@/lib/store/types';

export type FaceView = Readonly<{ id: string | null; name: string; initials: string; photo: string | null }>;
export type SeatView = FaceView & Readonly<{ seat: Seat; memberId: string; level: string | null; provisional: boolean; isMe: boolean }>;
export type CourtView = Readonly<{ text: string; state: CourtState }>;
export type MatchView = Readonly<{
  id: string;
  day: string;
  time: string;
  end: string;
  status: MatchStatus;
  visibility: Visibility;
  range: string | null;
  kind: string | null;
  /** Cada plaza es para una mujer o para un hombre. */
  mixed: boolean;
  friendly: boolean;
  tag: StatusTag;
  /** Cómo va la pista; solo mientras el partido está por jugar. */
  court: CourtView | null;
  seats: ReadonlyArray<SeatView | null>;
  /** En un cruce, quién falta por contestar en cada plaza: no es una plaza para cualquiera. */
  expected: ReadonlyArray<string | null>;
  mine: boolean;
}>;
export type People = ReadonlyMap<string, Member>;

export const initialsOf = (m: Member | undefined): string =>
  m?.firstName && m.lastName ? `${m.firstName.charAt(0)}${m.lastName.charAt(0)}`.toUpperCase() : '–';

export function faceOf(m: Member | undefined, full = false): FaceView {
  const gone = !m || m.status === 'borrado';
  return {
    id: gone ? null : m.id, name: full ? fullName(m) : shortName(m), initials: initialsOf(m),
    photo: gone || !m.photo ? null : `/app/foto/${m.id}?v=${encodeURIComponent(m.photo)}`,
  };
}

export function seatView(m: Member | undefined, memberId: string, seat: Seat, viewerId: string, full: boolean): SeatView {
  const elo = m?.elo ?? null;
  return {
    ...faceOf(m, full), seat, memberId, isMe: memberId === viewerId,
    level: elo === null ? null : formatLevel(elo), provisional: elo !== null && isProvisional(m?.rated ?? 0),
  };
}

/** Mientras la plaza está guardada, solo la ve libre quien tiene el turno. */
function tagFor(m: Match, viewerId: string): StatusTag {
  if (m.status !== 'programado') return statusTag(m);
  if (heldUntil(m) !== null && !waiterOf(m, viewerId)?.until) return { text: 'Esperando respuesta', tone: 'cielo' };
  if (m.fixture && !isFull(m)) {
    const left = 4 - m.players.length;
    return { text: left === 1 ? 'Falta 1 respuesta' : `Faltan ${left} respuestas`, tone: 'oro' };
  }
  // La pista va aparte: la etiqueta solo habla de plazas.
  if (isFull(m)) return { text: 'Completo', tone: m.court.state === 'reservada' ? 'cesped' : 'cielo' };
  return statusTag({ ...m, court: { ...m.court, state: 'sin_reservar' } });
}

const COURT_TEXT: Record<CourtState, string> = { sin_reservar: 'Pista pendiente', reservada: 'Pista reservada', no_conseguida: 'No hay pista' };
export const courtView = (state: CourtState, number: number | null): CourtView =>
  ({ state, text: state === 'reservada' && number ? `Pista ${number} reservada` : COURT_TEXT[state] });

/** Cada pareja de un cruce ocupa su lado: a las plazas vacías les tocan, por orden, quienes no han entrado. */
function expectedIn(m: Match, people: People): ReadonlyArray<string | null> {
  if (!m.fixture || m.status !== 'programado') return [null, null, null, null];
  return [m.fixture.teams.a, m.fixture.teams.b].flatMap((team, side) => {
    const absent = team.filter((id) => !isPlayer(m, id));
    const empty = ([1, 2] as const).map((n) => !slotAt(m, (side * 2 + n) as Seat));
    return empty.map((free, i) => {
      const id = free ? absent[i === 1 && empty[0] ? 1 : 0] : undefined;
      return id ? shortName(people.get(id)) : null;
    });
  });
}

export function matchView(m: Match, people: People, viewerId: string, full = false): MatchView {
  const open = m.visibility === 'abierto';
  return {
    id: m.id, day: m.day, time: m.time, end: plusMinutes(m.time, MATCH_MINUTES), status: m.status, visibility: m.visibility,
    range: open ? rangeText(m.range) : null, kind: open ? kindText[m.kind] : null, mixed: m.kind === 'mixto', friendly: m.friendly, tag: tagFor(m, viewerId),
    court: m.status === 'programado' ? courtView(m.court.state, m.court.number) : null,
    seats: SEATS.map((seat) => {
      const slot = slotAt(m, seat);
      return slot && seatView(people.get(slot.memberId), slot.memberId, seat, viewerId, full);
    }),
    expected: expectedIn(m, people),
    mine: isPlayer(m, viewerId),
  };
}

export const levelText = (s: { level: string | null; provisional: boolean }): string =>
  s.level ? `${s.provisional ? '≈' : ''}${s.level}` : '';
export const levelSpoken = (s: { level: string | null; provisional: boolean }): string =>
  s.level ? `nivel ${s.provisional ? 'provisional ' : ''}${s.level}` : 'sin nivel';

/** La misma pista, contada para un lector de pantalla. */
export function spokenPairs(seats: ReadonlyArray<SeatView | null>, mixed = false, expected: ReadonlyArray<string | null> = []): ReadonlyArray<string> {
  const empty = (i: number) => (expected[i] ? `${expected[i].replace(/\.$/, '')}, sin contestar` : mixed ? `plaza libre para ${seatGender((i + 1) as Seat) === 'mujer' ? 'una mujer' : 'un hombre'}` : 'plaza libre');
  const one = (i: number) => {
    const s = seats[i];
    return s ? `${s.isMe ? 'Tú' : s.name.replace(/\.$/, '')}, ${levelSpoken(s)}` : empty(i);
  };
  return [0, 2].map((i) => `Pareja ${i / 2 + 1}: ${one(i)}; ${one(i + 1)}.`);
}
