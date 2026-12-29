import type { Gender, Match, NoticeDraft } from '@/lib/domain/match';
import type { LevelChange } from '@/lib/domain/rating';
import type { MemberRole } from '@/lib/domain/roles';
import type { Clock, Day } from '@/lib/domain/time';

export type MemberStatus = 'pendiente' | 'aprobado' | 'rechazado' | 'suspendido' | 'borrado';

export type Member = Readonly<{
  id: string;
  status: MemberStatus;
  /** Cargo nombrado desde la app. Para saber qué puede hacer alguien, usa `roleOf`. */
  role: MemberRole;
  firstName: string | null;
  lastName: string | null;
  memberNumber: string | null;
  gender: Gender;
  email: string | null;
  elo: number | null;
  /** Partidos cerrados con ganador: los que cuentan para la fiabilidad. */
  rated: number;
  played: number;
  won: number;
  mail: boolean;
  photo: string | null;
  reason: string | null;
  requestedAt: number;
  decidedAt: number | null;
}>;

export type MemberPatch = Partial<Omit<Member, 'id' | 'elo' | 'rated' | 'played' | 'won'>>;

export type Notice = Readonly<{
  id: string;
  kind: string;
  text: string;
  href: string;
  readAt: number | null;
  createdAt: number;
}>;

export type LevelEntry = LevelChange & Readonly<{ matchId: string; createdAt: number }>;
export type CommitResult = 'ok' | 'conflicto' | 'dia_ocupado' | 'pista_ocupada';
export type Commit = Readonly<{
  match: Match;
  /** Versión que se leyó, o null si el partido es nuevo. */
  expected: number | null;
  notices: ReadonlyArray<NoticeDraft>;
  levels: ReadonlyArray<LevelChange>;
}>;
/** «pendiente» lo devuelve a la cola para otro intento. */
export type MailState = 'enviado' | 'fallido' | 'pendiente';
export type OutgoingMail = Readonly<{ id: string; email: string; body: string; href: string }>;

export interface Store {
  getMember(id: string): Promise<Member | null>;
  getMembers(ids: ReadonlyArray<string>): Promise<ReadonlyArray<Member>>;
  membersByEmail(emails: ReadonlyArray<string>): Promise<ReadonlyArray<Member>>;
  membersByStatus(status: MemberStatus): Promise<ReadonlyArray<Member>>;
  /** Socios aprobados con un cargo nombrado desde la app. */
  membersWithRole(): Promise<ReadonlyArray<Member>>;
  searchMembers(text: string): Promise<ReadonlyArray<Member>>;
  numbersInUse(numbers: ReadonlyArray<string>): Promise<Readonly<Record<string, number>>>;
  insertMember(member: Member): Promise<boolean>;
  /** Cambia un socio solo si sigue en uno de los estados indicados y, si se pide, con ese cargo. */
  updateMember(id: string, from: ReadonlyArray<MemberStatus>, patch: MemberPatch, role?: MemberRole): Promise<boolean>;
  /** Guarda el nivel inicial solo si aún no tiene partidos que cuenten. */
  setInitialElo(id: string, elo: number): Promise<boolean>;
  /** Borra sus datos y su acceso. */
  forget(id: string): Promise<void>;

  getMatch(id: string): Promise<Match | null>;
  getMatchByCode(code: string): Promise<Match | null>;
  /** Partidos programados de esos días que esa persona puede ver en la lista. */
  listScheduled(from: Day, to: Day, viewerId: string): Promise<ReadonlyArray<Match>>;
  listForMember(memberId: string): Promise<ReadonlyArray<Match>>;
  listInReview(): Promise<ReadonlyArray<Match>>;
  listDue(now: number, limit: number): Promise<ReadonlyArray<Match>>;
  courtsTaken(day: Day): Promise<Readonly<Record<Clock, ReadonlyArray<number>>>>;
  commit(change: Commit): Promise<CommitResult>;

  levelsOf(memberId: string, limit: number): Promise<ReadonlyArray<LevelEntry>>;
  levelsIn(matchIds: ReadonlyArray<string>): Promise<ReadonlyArray<LevelEntry>>;

  listNotices(memberId: string, limit: number): Promise<ReadonlyArray<Notice>>;
  countUnread(memberId: string): Promise<number>;
  markRead(memberId: string, id: string | 'todos'): Promise<void>;
  /** Avisos de cuenta. `force` los manda por correo aunque el socio lo tenga apagado. */
  addNotice(draft: NoticeDraft, force: boolean): Promise<void>;
  claimMail(limit: number): Promise<ReadonlyArray<OutgoingMail>>;
  mailDone(id: string, state: MailState): Promise<void>;

  getHours(): Promise<ReadonlyArray<Clock>>;
  setHours(hours: ReadonlyArray<Clock>): Promise<void>;

  savePhoto(memberId: string, webp: Uint8Array): Promise<string>;
  readPhoto(memberId: string): Promise<Uint8Array | null>;
  deletePhoto(memberId: string): Promise<void>;

  /** Borra lo caducado y devuelve las cuentas que hay que eliminar. */
  purge(now: number): Promise<ReadonlyArray<string>>;
}

export const DEFAULT_HOURS: ReadonlyArray<Clock> = [
  '09:00', '10:30', '12:00', '13:30', '15:00', '16:30', '18:00', '19:30', '21:00',
];
