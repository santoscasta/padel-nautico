import type { Gender, Match, MatchStatus, StatusTag } from '@/lib/domain/match';
import { canBookCourt, isPlayer } from '@/lib/domain/match';
import { hasLead } from '@/lib/domain/commands';
import { bookingOpensAt, dayShort, momentText, startOf } from '@/lib/domain/time';
import { appUrl } from '@/lib/env';
import type { Member } from '@/lib/store/types';
import { bookingSteps } from '@/lib/view/booking-guide';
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
  bookingSteps: ReadonlyArray<string>;
  opens: string | null;
  booker: string;
  organizer: string;
  court: Readonly<{ state: Match['court']['state']; number: number | null; holder: string | null; holderId: string | null; holderIsMe: boolean }>;
  otherCourts: ReadonlyArray<number>;
  hours: ReadonlyArray<string>;
  share: Readonly<{ text: string; url: string }> | null;
  elo: number | null;
  gender: Gender;
}>;

type Input = Readonly<{
  match: Match; people: People; me: Member; isAdmin: boolean; now: number; block: string | null; code: string | null;
  hours: ReadonlyArray<string>; taken: Readonly<Record<string, ReadonlyArray<number>>>;
}>;

const JUST_NOW_MS = 10_000;

export function detailOf({ match: m, people, me, isAdmin, now, block, code, hours, taken }: Input): MatchDetail {
  const inside = isPlayer(m, me.id);
  const mySlot = m.players.find((p) => p.memberId === me.id);
  const view = matchView(m, people, me.id, inside || isAdmin);
  const short = matchView(m, people, me.id);
  const nameOf = (id: string | null) => short.seats.find((s) => s?.memberId === id)?.name ?? '';
  const editable = m.status === 'programado' && now < startOf(m);
  const url = `${appUrl()}/p/${m.code}`;
  const canShare = editable && (inside || m.visibility === 'abierto');
  return {
    view, tag: view.tag, status: m.status, dayText: dayShort(m.day), step: nextStepFor(m, me.id, now, block),
    code, isPlayer: inside, justJoined: now - (mySlot?.joinedAt ?? 0) < JUST_NOW_MS, isOrganizer: m.organizerId === me.id, isBooker: m.bookerId === me.id, isAdmin, editable,
    canBook: canBookCourt(m, now), bookingSteps: bookingSteps(m), opens: now < bookingOpensAt(m.day) ? momentText(bookingOpensAt(m.day)) : null,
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
