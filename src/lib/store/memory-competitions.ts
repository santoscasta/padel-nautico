import { nextCompetitionAt } from '@/lib/domain/competition/advance';
import { followMatch, isOrphan } from '@/lib/domain/competition/match-link';
import type { CompetitionState, CompetitionStatus } from '@/lib/domain/competition/types';
import type { Match, NoticeDraft } from '@/lib/domain/match';
import type { CompetitionChange, CompetitionStore } from './types';

type Source = Readonly<{ matches: () => ReadonlyArray<Match>; notify: (draft: NoticeDraft) => Promise<void> }>;

export class MemoryCompetitions implements CompetitionStore {
  private states: ReadonlyMap<string, CompetitionState> = new Map();

  constructor(private readonly source: Source) {}

  async get(id: string) { return this.states.get(id) ?? null; }
  async list(statuses: ReadonlyArray<CompetitionStatus>, limit: number) {
    return [...this.states.values()].filter((s) => statuses.includes(s.competition.status))
      .toSorted((a, b) => b.competition.createdAt - a.competition.createdAt || a.competition.id.localeCompare(b.competition.id))
      .slice(0, limit);
  }
  async listDue(now: number, limit: number) {
    return [...this.states.values()].filter((s) => (nextCompetitionAt(s) ?? Infinity) <= now)
      .slice(0, limit).map((s) => s.competition.id);
  }
  async drifted(before: number) {
    return this.source.matches().filter((m) => {
      if (!m.fixture) return false;
      const state = this.states.get(m.fixture.competitionId) ?? null;
      const behind = state !== null && followMatch(state, m, null, { now: 0, admins: [] }).state !== state;
      return behind || (isOrphan(state, m) && m.createdAt < before);
    });
  }
  async matches(ids: ReadonlyArray<string>) { return this.source.matches().filter((m) => ids.includes(m.id)); }

  async save({ state, expected, notices }: CompetitionChange) {
    const { id } = state.competition;
    const current = this.states.get(id);
    if (expected === null ? current : current?.competition.version !== expected) return false;
    const version = expected === null ? 1 : expected + 1;
    this.states = new Map([...this.states, [id, { ...state, competition: { ...state.competition, version } }]]);
    for (const n of notices) await this.source.notify(n);
    return true;
  }
}
