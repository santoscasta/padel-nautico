import { randomUUID } from 'node:crypto';
import { FAREWELL_KIND, FAREWELL_LINK_MS, FAREWELL_MAIL_MS, farewellHref, LEAVE_KEPT_MS } from '@/lib/domain/farewell';
import { dayOf, MINUTE } from '@/lib/domain/time';
import { RETRY_MS, type FarewellStore, type LeaveAnswer, type MailState, type OutgoingMail } from './types';

const LEASE_MS = 15 * MINUTE;
type Farewell = Readonly<{ id: string; email: string | null; state: MailState | 'enviando'; mailAt: number; createdAt: number }>;

export class MemoryFarewells implements FarewellStore {
  private open: ReadonlyArray<Farewell> = [];
  private answers: ReadonlyArray<LeaveAnswer> = [];

  constructor(private readonly clock: () => number) {}

  private change(ids: ReadonlyArray<string>, patch: Partial<Farewell>): void {
    this.open = this.open.map((f) => (ids.includes(f.id) ? { ...f, ...patch } : f));
  }

  async add(email: string) {
    const now = this.clock();
    this.open = [...this.open, { id: randomUUID(), email, state: 'pendiente', mailAt: now, createdAt: now }];
  }
  async isOpen(id: string) { return this.open.some((f) => f.id === id && f.createdAt >= this.clock() - FAREWELL_LINK_MS); }
  async answer(id: string, answer: LeaveAnswer) {
    if (!(await this.isOpen(id))) return false;
    this.open = this.open.filter((f) => f.id !== id);
    this.answers = [answer, ...this.answers];
    return true;
  }
  async reasons() { return this.answers; }

  async claim(limit: number): Promise<ReadonlyArray<OutgoingMail>> {
    const now = this.clock();
    const picked = this.open.filter((f) => (f.state === 'pendiente' || f.state === 'enviando') && f.mailAt <= now
      && f.createdAt > now - FAREWELL_MAIL_MS).slice(0, limit);
    this.change(picked.map((f) => f.id), { state: 'enviando', mailAt: now + LEASE_MS });
    return picked.flatMap(({ id, email }) => (email
      ? [{ id, email, body: '', href: farewellHref(id), kind: FAREWELL_KIND, firstName: null }] : []));
  }
  async done(id: string, state: MailState) {
    this.change([id], state === 'pendiente' ? { state, mailAt: this.clock() + RETRY_MS } : { state, email: null });
  }
  async release(ids: ReadonlyArray<string>) { this.change(ids, { state: 'pendiente', mailAt: this.clock() }); }

  purge(now: number): void {
    this.open = this.open.filter((f) => f.createdAt >= now - FAREWELL_LINK_MS)
      .map((f) => (f.createdAt < now - FAREWELL_MAIL_MS ? { ...f, email: null } : f));
    this.answers = this.answers.filter((a) => a.day >= dayOf(now - LEAVE_KEPT_MS));
  }
}
