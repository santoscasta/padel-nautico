import type { Gender, Match, MatchStatus, StatusTag } from '@/lib/domain/match';
import { canReportAbsence, type Absence } from '@/lib/domain/absences';
import { inviteFor } from '@/lib/domain/access';
import { heldUntil, waiterOf } from '@/lib/domain/waitlist';
import { canBookCourt, isFull, isPlayer } from '@/lib/domain/match';
import { hasLead } from '@/lib/domain/commands';
import { bookingOpensAt, dayShort, momentText, startOf } from '@/lib/domain/time';
import { appUrl } from '@/lib/env';
import { shortName } from '@/lib/service/deps';
import { canRepeat, fitsMatch } from '@/lib/service/seats';
import { formatLevel } from '@/lib/domain/level';
import type { Check } from '@/components/ui/Checks';
import type { Member } from '@/lib/store/types';
import { matchView, type MatchView, type People } from '@/lib/view/match-view';
import { nextStepFor, shareText, type NextStep } from '@/lib/view/next-step';

/** Todo lo que necesita la ficha, ya filtrado para quien la mira. */
export type MatchDetail = Readonly<{
  view: MatchView;
  tag: StatusTag;
  status: MatchStatus;
  dayText: string;
  step: NextStep;
  code: string | null;
  isPlayer: boolean;
  justJoined: boolean;
  isOrganizer: boolean;
  isBooker: boolean;
  isAdmin: boolean;
  /** Programado y sin empezar: todavía se puede cambiar. */
  editable: boolean;
  canBook: boolean;
  opens: string | null;
  booker: string;
  organizer: string;
  court: Readonly<{ state: Match['court']['state']; number: number | null; holder: string | null; holderId: string | null; holderIsMe: boolean }>;
  otherCourts: ReadonlyArray<number>;
  hours: ReadonlyArray<string>;
  share: Readonly<{ text: string; url: string }> | null;
  elo: number | null;
  /** «2 personas en lista de espera», para quien juega. */
  /** Nombre del torneo o la liga, si es un cruce. */
  fixture: string | null;
  waiting: string | null;
  /** Partido de ese día cuya lista de espera dejaría al unirse. */
  leavesList: string | null;
  inviter: Readonly<{ id: string; name: string }> | null;
  /** Compañeros a los que se puede invitar ahora. */
  invitable: ReadonlyArray<Check>;
  canInvite: boolean;
  repeat: Readonly<{ href: string; done: boolean }> | null;
  /** Los otros tres, para guardarlos. */
  savable: ReadonlyArray<Check>;
  absences: Readonly<{ options: ReadonlyArray<Check>; reported: ReadonlyArray<string> }> | null;
  gender: Gender;
}>;

type Input = Readonly<{
  match: Match; people: People; me: Member; isAdmin: boolean; now: number; block: string | null; code: string | null;
  hours: ReadonlyArray<string>; taken: Readonly<Record<string, ReadonlyArray<number>>>;
  waitBlock: string | null;
  companions: ReadonlyArray<Member>;
  hopeful: ReadonlyArray<Match>;
  reported: ReadonlyArray<Absence>;
  repeated: Match | null;
}>;

const option = (p: Member): Check => ({ value: p.id, label: shortName(p), hint: p.elo === null ? undefined : `Nivel ${formatLevel(p.elo)}` });

function waitingText(m: Match): string | null {
  if (m.waiting.length === 0 || heldUntil(m) !== null) return null;
  return m.waiting.length === 1 ? '1 persona en lista de espera' : `${m.waiting.length} personas en lista de espera`;
}

/** Compañeros, repetir y ausencias: solo para quien juega el partido. */
function socialOf({ match: m, people, me, now, companions, hopeful, reported, repeated }: Input) {
  const inside = isPlayer(m, me.id);
  const others = inside ? m.players.filter((p) => p.memberId !== me.id).flatMap((p) => people.get(p.memberId) ?? []) : [];
  const alive = others.filter((p) => p.status === 'aprobado');
  const saved = companions.map((p) => p.id);
  const sameDay = hopeful.find((x) => x.day === m.day && x.id !== m.id && waiterOf(x, me.id));
  const invite = inviteFor(m, me.id);
  const free = inside && !isFull(m) && !m.fixture && m.status === 'programado' && now < startOf(m);
  const taken = [...m.players.map((p) => p.memberId), ...m.invites.map((i) => i.memberId)];
  return {
    fixture: m.fixture?.title ?? null,
    waiting: inside ? waitingText(m) : null,
    leavesList: sameDay ? `Saldrás de la lista de espera del partido de las ${sameDay.time}.` : null,
    inviter: invite && !inside ? { id: invite.by, name: shortName(people.get(invite.by)) } : null,
    canInvite: free,
    invitable: free ? companions.filter((p) => !taken.includes(p.id) && fitsMatch(m, p)).map(option) : [],
    repeat: canRepeat(m, me.id) ? { href: repeated ? `/app/partidos/${repeated.id}` : `/app/partidos/nuevo?repetir=${m.id}`, done: repeated !== null } : null,
    savable: m.status === 'cerrado' ? alive.filter((p) => !saved.includes(p.id)).map(option) : [],
    absences: m.players.length === 4 && canReportAbsence(m, me.id, now)
      ? { options: others.map((p) => ({ value: p.id, label: shortName(p) })), reported: reported.filter((a) => a.matchId === m.id).map((a) => a.memberId) }
      : null,
  };
}

const JUST_NOW_MS = 10_000;

export function detailOf(input: Input): MatchDetail {
  const { match: m, people, me, isAdmin, now, block, waitBlock, code, hours, taken } = input;
  const social = socialOf(input);
  const inside = isPlayer(m, me.id);
  const mySlot = m.players.find((p) => p.memberId === me.id);
  const view = matchView(m, people, me.id, inside || isAdmin);
  const short = matchView(m, people, me.id);
  const nameOf = (id: string | null) => short.seats.find((s) => s?.memberId === id)?.name ?? '';
  const editable = m.status === 'programado' && now < startOf(m);
  const url = `${appUrl()}/p/${m.code}`;
  const canShare = editable && !m.fixture && heldUntil(m) === null && (inside || m.visibility === 'abierto');
  return {
    ...social,
    view, tag: view.tag, status: m.status, dayText: dayShort(m.day), step: nextStepFor(m, me.id, now, { join: block, wait: waitBlock, inviter: social.inviter?.name }),
    code, isPlayer: inside, justJoined: now - (mySlot?.joinedAt ?? 0) < JUST_NOW_MS, isOrganizer: m.organizerId === me.id, isBooker: m.bookerId === me.id, isAdmin, editable,
    canBook: canBookCourt(m, now), opens: now < bookingOpensAt(m.day) ? momentText(bookingOpensAt(m.day)) : null,
    booker: nameOf(m.bookerId), organizer: nameOf(m.organizerId),
    court: {
      state: m.court.state, number: m.court.number, holder: m.court.holderId && inside ? nameOf(m.court.holderId) : null,
      holderId: inside ? m.court.holderId : null, holderIsMe: m.court.holderId === me.id,
    },
    otherCourts: (taken[m.time] ?? []).filter((n) => n !== m.court.number),
    hours: hours.filter((h) => h !== m.time && hasLead(m.day, h, now) && (taken[h] ?? []).length < 4),
    share: canShare ? { text: shareText(m, dayShort(m.day), url), url } : null, elo: me.elo, gender: me.gender,
  };
}
