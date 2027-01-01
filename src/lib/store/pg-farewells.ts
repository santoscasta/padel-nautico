import { z } from 'zod';
import { FAREWELL_KIND, FAREWELL_LINK_MS, FAREWELL_MAIL_MS, farewellHref, LEAVE_KEPT_MS, type LeaveReason } from '@/lib/domain/farewell';
import { dayOf } from '@/lib/domain/time';
import type { Db } from './db';
import { RETRY_MS, type FarewellStore, type LeaveAnswer, type MailState, type OutgoingMail } from './types';

type Row = Record<string, unknown>;
const isId = (id: string): boolean => z.guid().safeParse(id).success;
const before = (now: number, ms: number): string => new Date(now - ms).toISOString();

export class PgFarewells implements FarewellStore {
  constructor(private readonly db: Db, private readonly clock: () => number) {}

  /** Lo creado antes ya no se puede contestar, aunque aún no se haya limpiado. */
  private oldest(): string { return before(this.clock(), FAREWELL_LINK_MS); }

  private async all(sql: string, ...params: unknown[]): Promise<Row[]> {
    return (await this.db.query(sql, params)).rows;
  }

  async add(email: string) {
    await this.all('insert into club_farewells (email) values ($1)', email);
  }
  async isOpen(id: string) {
    return isId(id) && (await this.all('select 1 from club_farewells where id = $1 and created_at >= $2', id, this.oldest())).length === 1;
  }
  async answer(id: string, { reason, comment, day }: LeaveAnswer) {
    if (!isId(id)) return false;
    return (await this.all(`with used as (delete from club_farewells where id = $1 and created_at >= $5 returning id)
      insert into club_leave_reasons (reason, comment, day) select $2, $3, $4::date from used returning id`, id, reason, comment, day, this.oldest())).length === 1;
  }
  async reasons() {
    const found = await this.all(`select reason, comment, to_char(day, 'YYYY-MM-DD') as day from club_leave_reasons order by id desc`);
    return found.map((r) => ({ reason: r.reason as LeaveReason, comment: r.comment === null ? null : String(r.comment), day: String(r.day) }));
  }

  // ── Cola de correo: las mismas reglas que club_claim_mail. La vacía PgStore junto con los avisos. ──
  async claim(limit: number): Promise<ReadonlyArray<OutgoingMail>> {
    const found = await this.all(`with picked as (
        select id from club_farewells where mail_state in ('pendiente', 'enviando') and email is not null
          and mail_at <= now() and created_at > now() - interval '1 day'
        order by mail_at limit $1 for update skip locked)
      update club_farewells f set mail_state = 'enviando', mail_at = now() + interval '15 minutes'
      from picked where f.id = picked.id returning f.id, f.email`, limit);
    return found.map((r) => ({
      id: String(r.id), email: String(r.email), body: '', href: farewellHref(String(r.id)), kind: FAREWELL_KIND, firstName: null,
    }));
  }
  async done(id: string, state: MailState) {
    await this.all(`update club_farewells set mail_state = $2, email = case when $2 = 'pendiente' then email end,
      mail_at = case when $2 = 'pendiente' then now() + $3 * interval '1 millisecond' else mail_at end where id = $1`, id, state, RETRY_MS);
  }
  async release(ids: ReadonlyArray<string>) {
    await this.all(`update club_farewells set mail_state = 'pendiente', mail_at = now() where id = any($1::uuid[])`, [...ids]);
  }

  async purge(now: number) {
    await this.all('update club_farewells set email = null where email is not null and created_at < $1', before(now, FAREWELL_MAIL_MS));
    await this.all('delete from club_farewells where created_at < $1', before(now, FAREWELL_LINK_MS));
    await this.all('delete from club_leave_reasons where day < $1::date', dayOf(now - LEAVE_KEPT_MS));
  }
}
