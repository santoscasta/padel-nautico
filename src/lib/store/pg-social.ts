import type { Absence } from '@/lib/domain/absences';
import { isSlot, type Availability, type BandId, type SlotKey, type Wish } from '@/lib/domain/availability';
import type { Day } from '@/lib/domain/time';
import type { Db } from './db';
import { matchFrom, memberFrom } from './rows';
import { MATCH } from './sql';
import type { SocialStore } from './types';

type Row = Record<string, unknown>;
const iso = (ms: number): string => new Date(ms).toISOString();
const ABSENCE = `select match_id, member_id, reported_by, extract(epoch from match_start) * 1000 as start_ms, dismissed from club_absences`;
const absenceFrom = (r: Row): Absence => ({
  matchId: String(r.match_id), memberId: String(r.member_id), by: String(r.reported_by),
  matchStart: Number(r.start_ms), dismissed: Boolean(r.dismissed),
});

/** Quien lo llama ya ha comprobado quién pide. */
export class PgSocial implements SocialStore {
  constructor(private readonly db: Db) {}

  private async all(sql: string, ...params: unknown[]): Promise<Row[]> {
    return (await this.db.query(sql, params)).rows;
  }
  private async ids(sql: string, ...params: unknown[]): Promise<string[]> {
    return (await this.all(sql, ...params)).map((r) => String(r.id));
  }

  async getAvailability(memberId: string): Promise<Availability> {
    const [row] = await this.all('select is_on, slots from club_availability where member_id = $1', memberId);
    return row ? { on: Boolean(row.is_on), slots: (row.slots as string[]).filter(isSlot) } : { on: false, slots: [] };
  }
  async setAvailability(memberId: string, { on, slots }: Availability) {
    await this.all(`insert into club_availability (member_id, is_on, slots) values ($1, $2, $3::text[])
      on conflict (member_id) do update set is_on = excluded.is_on, slots = excluded.slots, updated_at = now()`, memberId, on, [...slots]);
  }
  async wishes(memberId: string, from: string) {
    const found = await this.all(`select day::text as day, band from club_wishes where member_id = $1 and day >= $2
      order by club_wishes.day, array_position(array['manana', 'tarde', 'noche'], band)`, memberId, from);
    return found.map((r): Wish => ({ day: String(r.day), band: r.band as BandId }));
  }
  async setWishes(memberId: string, wishes: ReadonlyArray<Wish>) {
    await this.all(`with mine as (select * from unnest($2::date[], $3::text[]) as x(day, band)),
        gone as (delete from club_wishes w where w.member_id = $1 and not exists (select 1 from mine where mine.day = w.day and mine.band = w.band))
      insert into club_wishes (member_id, day, band) select $1, day, band from mine on conflict do nothing`,
    memberId, wishes.map((w) => w.day), wishes.map((w) => w.band));
  }
  async untoldWishes(from: string) {
    const found = await this.all('select member_id, day::text as day, band from club_wishes where told_at is null and day >= $1 order by club_wishes.day', from);
    return found.map((r) => ({ memberId: String(r.member_id), day: String(r.day), band: r.band as BandId }));
  }
  async tellWish(memberId: string, { day, band }: Wish) {
    return (await this.all(`update club_wishes set told_at = now() where member_id = $1 and day = $2 and band = $3 and told_at is null
      returning band`, memberId, day, band)).length === 1;
  }
  async seekers(slot: SlotKey, day: string, since: number) {
    const found = await this.all(`select to_jsonb(t) as r, (select count(*)::int from club_notices n
        where n.member_id = t.id and n.kind = 'avisame' and n.push_text is not null and n.created_at >= $3) as heard, w.member_id is not null as wished
      from club_members t
      left join club_availability a on a.member_id = t.id and a.is_on and a.slots @> array[$1::text]
      left join club_wishes w on w.member_id = t.id and w.day = $2 and w.band = split_part($1::text, '-', 2)
      where t.status = 'aprobado' and t.elo is not null and (a.member_id is not null or w.member_id is not null)
        and not exists (select 1 from club_match_players p where p.member_id = t.id and p.day = $2 and p.active)`, slot, day, iso(since));
    return found.map((r) => ({ member: memberFrom(r.r as Row), heard: Number(r.heard), wished: Boolean(r.wished) }));
  }

  companions(memberId: string) {
    return this.ids('select other_id as id from club_companions where member_id = $1 order by created_at', memberId);
  }
  async addCompanions(memberId: string, ids: ReadonlyArray<string>) {
    await this.all(`insert into club_companions (member_id, other_id) select $1::uuid, unnest($2::uuid[]) on conflict do nothing`, memberId, [...ids]);
  }
  async removeCompanion(memberId: string, id: string) {
    await this.all('delete from club_companions where member_id = $1 and other_id = $2', memberId, id);
  }
  partners(memberId: string, limit: number) {
    return this.ids(`select o.member_id as id from club_match_players me
      join club_match_players o on o.match_id = me.match_id and o.member_id <> me.member_id
      join club_matches m on m.id = me.match_id and m.status not in ('programado', 'cancelado')
      where me.member_id = $1 group by o.member_id order by max(m.day) desc, o.member_id limit $2`, memberId, limit);
  }
  playedWith(memberId: string, ids: ReadonlyArray<string>) {
    return this.ids(`select distinct o.member_id as id from club_match_players me
      join club_match_players o on o.match_id = me.match_id and o.member_id <> me.member_id
      join club_matches m on m.id = me.match_id and m.status not in ('programado', 'cancelado')
      where me.member_id = $1 and o.member_id = any($2::uuid[])`, memberId, [...ids]);
  }

  mutes(memberId: string) {
    return this.ids('select other_id as id from club_mutes where member_id = $1', memberId);
  }
  mutedBy(memberId: string, ids: ReadonlyArray<string>) {
    return this.ids('select member_id as id from club_mutes where other_id = $1 and member_id = any($2::uuid[])', memberId, [...ids]);
  }
  async setMute(memberId: string, id: string, on: boolean) {
    await this.all(on
      ? 'insert into club_mutes (member_id, other_id) values ($1, $2) on conflict do nothing'
      : 'delete from club_mutes where member_id = $1 and other_id = $2', memberId, id);
  }
  async invitesSince(memberId: string, since: number) {
    const [row] = await this.all(`select count(*)::int as n from club_matches m, jsonb_array_elements(m.extra -> 'invites') i
      where m.extra -> 'invites' @> jsonb_build_array(jsonb_build_object('by', $1::text))
        and i ->> 'by' = $1::text and (i ->> 'at')::numeric >= $2::numeric`, memberId, since);
    return Number(row.n);
  }

  async hopefulFor(memberId: string) {
    const found = await this.all(`${MATCH} where m.status = 'programado' and (
        m.extra -> 'waiting' @> jsonb_build_array(jsonb_build_object('memberId', $1::text))
        or m.extra -> 'invites' @> jsonb_build_array(jsonb_build_object('memberId', $1::text, 'muted', false)))
      order by m.day, m.time`, memberId);
    return found.map((r) => matchFrom(r.r as Row))
      .filter((m) => m.waiting.some((w) => w.memberId === memberId && !w.muted) || m.invites.some((i) => i.memberId === memberId && !i.muted));
  }
  async heldOn(day: Day) {
    const found = await this.all(`select distinct w ->> 'memberId' as id from club_matches m, jsonb_array_elements(m.extra -> 'waiting') w
      where m.day = $1::date and m.status = 'programado' and jsonb_typeof(w -> 'until') = 'number'`, day);
    return found.map((r) => String(r.id));
  }
  async hasProposed(memberId: string, day: Day) {
    return (await this.all(`select 1 from club_matches where day = $2::date and extra ->> 'proposedBy' = $1 limit 1`, memberId, day)).length > 0;
  }
  async repeatOf(matchId: string) {
    const [row] = await this.all(`${MATCH} where m.repeat_of = $1 and m.status <> 'cancelado'`, matchId);
    return row ? matchFrom(row.r as Row) : null;
  }

  /** Lo ya descartado por un administrador sigue descartado. */
  async reportAbsences(matchId: string, by: string, ids: ReadonlyArray<string>, matchStart: number) {
    await this.all(`with gone as (
        delete from club_absences where match_id = $1 and reported_by = $2 and member_id <> all($3::uuid[]) and not dismissed)
      insert into club_absences (match_id, member_id, reported_by, match_start, dismissed)
      select $1, x, $2, $4, exists (select 1 from club_absences a where a.match_id = $1 and a.member_id = x and a.dismissed)
      from unnest($3::uuid[]) x on conflict do nothing`, matchId, by, [...ids], iso(matchStart));
  }
  async absencesBy(memberId: string) {
    return (await this.all(`${ABSENCE} where reported_by = $1`, memberId)).map(absenceFrom);
  }
  async absencesOf(since: number, memberId?: string) {
    return (await this.all(`${ABSENCE} where match_start >= $1 and ($2::uuid is null or member_id = $2) order by match_start desc`,
      iso(since), memberId ?? null)).map(absenceFrom);
  }
  async dismissAbsence(matchId: string, memberId: string) {
    await this.all('update club_absences set dismissed = true where match_id = $1 and member_id = $2', matchId, memberId);
  }
}
