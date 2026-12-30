import { chatHref } from '@/lib/domain/chat';
import type { Db } from './db';
import type { ChatMessage, ChatStore } from './types';

type Row = Record<string, unknown>;
const messageFrom = (r: Row): ChatMessage => ({
  id: String(r.id), matchId: String(r.match_id), memberId: String(r.member_id), text: String(r.body), at: Number(r.at_ms),
});
const UNREAD = `kind = 'chat' and read_at is null and href = $1`;

/** Quien lo llama ya ha comprobado quién pide. */
export class PgChat implements ChatStore {
  constructor(private readonly db: Db) {}

  private async all(sql: string, ...params: unknown[]): Promise<Row[]> {
    return (await this.db.query(sql, params)).rows;
  }

  async messages(matchId: string, limit: number) {
    const found = await this.all(`select id, match_id, member_id, body, extract(epoch from created_at) * 1000 as at_ms
      from club_messages where match_id = $1 order by id desc limit $2`, matchId, limit);
    return found.map(messageFrom).toReversed();
  }
  async post({ matchId, memberId, text, at }: Omit<ChatMessage, 'id'>) {
    await this.all('insert into club_messages (match_id, member_id, body, created_at) values ($1, $2, $3, $4)',
      matchId, memberId, text, new Date(at).toISOString());
  }
  async unread(matchId: string) {
    const found = await this.all(`select member_id, extract(epoch from created_at) * 1000 as since_ms from club_notices where ${UNREAD}`, chatHref({ id: matchId }));
    return found.map((r) => ({ memberId: String(r.member_id), since: Number(r.since_ms) }));
  }
  async dropUnread(matchId: string, memberIds: ReadonlyArray<string>) {
    await this.all(`delete from club_notices where ${UNREAD} and member_id = any($2::uuid[])`, chatHref({ id: matchId }), [...memberIds]);
  }
  async markRead(matchId: string, memberId: string) {
    await this.all(`update club_notices set read_at = now() where ${UNREAD} and member_id = $2`, chatHref({ id: matchId }), memberId);
  }
}
