import { z } from 'zod';
import { nextCompetitionAt } from '@/lib/domain/competition/advance';
import type { CompetitionState, CompetitionStatus } from '@/lib/domain/competition/types';
import type { Db } from './db';
import { matchFrom, noticeRow } from './rows';
import { MATCH } from './sql';
import type { CompetitionChange, CompetitionStore } from './types';

type Row = Record<string, unknown>;
const iso = (ms: number | null): string | null => (ms === null ? null : new Date(ms).toISOString());
const SELECT = 'select c.state, c.version from club_competitions c';

/** La versión que vale es la de la columna. */
const stateFrom = (r: Row): CompetitionState => {
  const state = r.state as CompetitionState;
  return { ...state, competition: { ...state.competition, version: Number(r.version) } };
};

/** Quien lo llama ya ha comprobado quién pide. */
export class PgCompetitions implements CompetitionStore {
  constructor(private readonly db: Db, private readonly clock: () => number) {}

  private async all(sql: string, ...params: unknown[]): Promise<Row[]> {
    return (await this.db.query(sql, params)).rows;
  }

  async get(id: string) {
    if (!z.guid().safeParse(id).success) return null;
    const [row] = await this.all(`${SELECT} where c.id = $1`, id);
    return row ? stateFrom(row) : null;
  }
  async list(statuses: ReadonlyArray<CompetitionStatus>, limit: number) {
    return (await this.all(`${SELECT} where c.status = any($1::text[]) order by c.created_at desc, c.id limit $2`, [...statuses], limit)).map(stateFrom);
  }
  async listDue(now: number, limit: number) {
    return (await this.all('select id from club_competitions where next_at <= $1 order by next_at limit $2', iso(now), limit))
      .map((r) => String(r.id));
  }
  async drifted(before: number) {
    return (await this.all(`${MATCH} where m.id in (select club_fixture_drift($1))`, iso(before))).map((r) => matchFrom(r.r as Row));
  }
  async matches(ids: ReadonlyArray<string>) {
    if (ids.length === 0) return [];
    return (await this.all(`${MATCH} where m.id = any($1::uuid[])`, [...ids])).map((r) => matchFrom(r.r as Row));
  }
  async save({ state, expected, notices }: CompetitionChange) {
    const { id, status, createdAt } = state.competition;
    const now = this.clock();
    const [row] = await this.all('select club_save_competition($1::jsonb) as ok', JSON.stringify({
      id, status, state, expected, next_at: iso(nextCompetitionAt(state)), created_at: iso(createdAt),
      notices: notices.map((n) => noticeRow(n, now)),
    }));
    return Boolean(row.ok);
  }
}
