/** Ausencias para la administración. Nunca llegan a las pantallas de los socios. */
import { ABSENCE_WINDOW_MS, type Absence } from '@/lib/domain/absences';
import { isPlayer, type Match } from '@/lib/domain/match';
import { capital, dayShort } from '@/lib/domain/time';
import { shortName } from '@/lib/service/deps';
import type { Store } from '@/lib/store/types';
import type { People } from './match-view';

export type AbsenceView = Readonly<{
  matchId: string; date: string; said: string; by: string; confirmed: boolean;
  /** Quien jugó el partido no decide sobre él. */
  canDismiss: boolean;
}>;
export type AbsencesByMember = ReadonlyMap<string, ReadonlyArray<AbsenceView>>;

function viewOf(m: Match, marks: ReadonlyArray<Absence>, people: People, admin: string): AbsenceView {
  return {
    matchId: m.id, date: `${capital(dayShort(m.day))}, ${m.time}`, said: `Lo ${marks.length === 1 ? 'dice' : 'dicen'} ${marks.length} de 3`,
    by: marks.map((a) => shortName(people.get(a.by))).join(', '), confirmed: m.status === 'cerrado', canDismiss: !isPlayer(m, admin),
  };
}

/** Un administrador no ve las marcas sobre sí mismo. */
export async function absencesFor(store: Store, admin: string, now: number): Promise<AbsencesByMember> {
  const live = (await store.social.absencesOf(now - ABSENCE_WINDOW_MS)).filter((a) => !a.dismissed && a.memberId !== admin);
  const [found, authors] = await Promise.all([
    Promise.all([...new Set(live.map((a) => a.matchId))].map((id) => store.getMatch(id))),
    store.getMembers([...new Set(live.map((a) => a.by))]),
  ]);
  const people: People = new Map(authors.map((p) => [p.id, p]));
  const matches = found.filter((m): m is Match => m !== null).toSorted((a, b) => b.day.localeCompare(a.day));
  return new Map([...new Set(live.map((a) => a.memberId))].map((id) => [id, matches.flatMap((m) => {
    const marks = live.filter((a) => a.memberId === id && a.matchId === m.id);
    return marks.length > 0 ? [viewOf(m, marks, people, admin)] : [];
  })]));
}
