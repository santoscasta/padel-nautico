import { CHAT_KEPT_MS, chatHref } from '@/lib/domain/chat';
import { dayOf, type Day } from '@/lib/domain/time';
import type { ChatMessage, ChatStore, Notice } from './types';

type OwnedNotice = Notice & Readonly<{ memberId: string }>;
type Source = Readonly<{
  dayOf: (matchId: string) => Day | undefined;
  notices: () => ReadonlyArray<OwnedNotice>;
  /** Conserva solo los avisos que cumplen la condición. */
  keep: (test: (n: OwnedNotice) => boolean) => void;
  markRead: (memberId: string, noticeId: string) => Promise<void>;
}>;

export class MemoryChat implements ChatStore {
  private all: ReadonlyArray<ChatMessage> = [];
  private last = 0;

  constructor(private readonly source: Source) {}

  private waiting(matchId: string): ReadonlyArray<OwnedNotice> {
    return this.source.notices().filter((n) => n.kind === 'chat' && n.readAt === null && n.href === chatHref({ id: matchId }));
  }

  async messages(matchId: string, limit: number) { return this.all.filter((x) => x.matchId === matchId).slice(-limit); }
  async post(message: Omit<ChatMessage, 'id'>) {
    this.last += 1;
    this.all = [...this.all, { ...message, id: String(this.last) }];
  }
  async unread(matchId: string) { return this.waiting(matchId).map((n) => ({ memberId: n.memberId, since: n.createdAt })); }
  async dropUnread(matchId: string, memberIds: ReadonlyArray<string>) {
    const gone = this.waiting(matchId).filter((n) => memberIds.includes(n.memberId)).map((n) => n.id);
    this.source.keep((n) => !gone.includes(n.id));
  }
  async markRead(matchId: string, memberId: string) {
    for (const n of this.waiting(matchId).filter((x) => x.memberId === memberId)) await this.source.markRead(memberId, n.id);
  }

  forget(id: string): void { this.all = this.all.filter((x) => x.memberId !== id); }
  purge(now: number): void {
    const limit = dayOf(now - CHAT_KEPT_MS);
    this.all = this.all.filter((x) => (this.source.dayOf(x.matchId) ?? '') >= limit);
  }
}
