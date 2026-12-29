import 'server-only';
import type { CompetitionState } from '@/lib/domain/competition/types';
import { playersOf } from '@/lib/domain/competition/base';
import type { Deps } from '@/lib/service/deps';
import type { Member } from '@/lib/store/types';
import type { People } from '@/lib/view/match-view';
import { memberIds, type Viewer } from './view';

export const FINISHED_SHOWN = 30;
const RUNNING_SHOWN = 100;

export const isId = (id: string): boolean => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);

export async function peopleOf(deps: Deps, states: ReadonlyArray<CompetitionState>): Promise<People> {
  const ids = [...new Set(states.flatMap(memberIds))];
  return new Map((await deps.store.getMembers(ids)).map((m): [string, Member] => [m.id, m]));
}

/** Lo que hace falta para pintar una competición a quien la mira. Solo se leen los partidos que puede ver. */
export async function sourcesFor(deps: Deps, s: CompetitionState, viewer: Viewer) {
  const visible = s.fixtures.filter((f) => f.status === 'con_fecha' && (viewer.isAdmin || playersOf(s, f).includes(viewer.id)));
  const [people, matches] = await Promise.all([
    peopleOf(deps, [s]), deps.store.competitions.matches(visible.flatMap((f) => f.matchId ?? [])),
  ]);
  return { people, viewer, matches: new Map(matches.map((m) => [m.id, m])), now: deps.now() };
}

export const running = (deps: Deps): Promise<ReadonlyArray<CompetitionState>> =>
  deps.store.competitions.list(['inscripcion', 'en_juego'], RUNNING_SHOWN);
