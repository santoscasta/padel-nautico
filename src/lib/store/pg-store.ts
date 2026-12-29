import { z } from 'zod';
import type { NoticeDraft } from '@/lib/domain/match';
import type { MemberRole } from '@/lib/domain/roles';
import type { Db } from './db';
import { commitPayload, levelFrom, matchFrom, memberFrom, memberPatchRow, memberRow, noticeFrom } from './rows';
import { searchWords } from './search';
import {
  DEFAULT_HOURS,
  type Commit, type CommitResult, type MailState, type Member, type MemberPatch, type MemberStatus, type OutgoingMail, type Store,
} from './types';

type Row = Record<string, unknown>;
const iso = (ms: number): string => new Date(ms).toISOString();

/** Las filas viajan como JSON, para que fechas y números lleguen igual con cualquier cliente de Postgres. */
const MATCH = `select to_jsonb(m) || jsonb_build_object('club_match_players',
  (select coalesce(jsonb_agg(to_jsonb(p)), '[]') from club_match_players p where p.match_id = m.id)) as r from club_matches m`;
const MEMBER = 'select to_jsonb(t) as r from club_members t';
const LEVEL = 'select to_jsonb(l) as r from club_level_changes l';

/** Los identificadores llegan en la dirección: uno mal escrito es «no existe», no un error. */
const isId = (id: string): boolean => z.guid().safeParse(id).success;

/** Quien lo llama ya ha comprobado quién pide. */
export class PgStore implements Store {
  constructor(private readonly db: Db) {}

  private async all(sql: string, ...params: unknown[]): Promise<Row[]> {
    return (await this.db.query(sql, params)).rows;
  }
  private async list<T>(from: (r: Row) => T, sql: string, ...params: unknown[]): Promise<T[]> {
    return (await this.all(sql, ...params)).map((row) => from(row.r as Row));
  }

  async getMember(id: string) {
    if (!isId(id)) return null;
    return (await this.list(memberFrom, `${MEMBER} where id = $1`, id))[0] ?? null;
  }
  async getMembers(ids: ReadonlyArray<string>) {
    return ids.length === 0 ? [] : this.list(memberFrom, `${MEMBER} where id = any($1::uuid[])`, [...new Set(ids)]);
  }
  async membersByEmail(emails: ReadonlyArray<string>) {
    return emails.length === 0 ? [] : this.list(memberFrom, `${MEMBER} where email = any($1::text[])`, [...emails]);
  }
  membersByStatus(status: MemberStatus) {
    return this.list(memberFrom, `${MEMBER} where status = $1 order by requested_at limit 200`, status);
  }
  membersWithRole() {
    return this.list(memberFrom, `${MEMBER} where role <> 'socio' and status = 'aprobado' order by first_name, last_name`);
  }
  searchMembers(text: string) {
    return this.list(memberFrom,
      `${MEMBER} where status <> 'borrado' and search like all($1::text[]) order by first_name, last_name limit 50`,
      searchWords(text).map((w) => `%${w}%`));
  }
  async numbersInUse(numbers: ReadonlyArray<string>) {
    const found = await this.all(
      'select member_number as n, count(*)::int as uses from club_members where member_number = any($1::text[]) group by 1', [...numbers]);
    return Object.fromEntries(found.map((r) => [String(r.n), Number(r.uses)]));
  }
  async insertMember(member: Member) {
    const row = memberRow(member);
    const columns = Object.keys(row);
    const added = await this.all(
      `insert into club_members (${columns.join(', ')}) values (${columns.map((_, i) => `$${i + 1}`).join(', ')})
       on conflict (id) do nothing returning id`, ...Object.values(row));
    return added.length === 1;
  }
  async updateMember(id: string, from: ReadonlyArray<MemberStatus>, patch: MemberPatch, role?: MemberRole) {
    // Los nombres de columna salen de una lista fija (rows.ts), nunca de lo que envía el navegador.
    const row = memberPatchRow(patch);
    const sets = Object.keys(row).map((column, i) => `${column} = $${i + 4}`);
    if (sets.length === 0) return false;
    return (await this.all(`update club_members set ${sets.join(', ')} where id = $1 and status = any($2::text[])
      and ($3::text is null or role = $3) returning id`, id, [...from], role ?? null, ...Object.values(row))).length === 1;
  }
  async setInitialElo(id: string, elo: number) {
    return (await this.all(
      `update club_members set elo = $2 where id = $1 and rated = 0 and status in ('pendiente','aprobado') returning id`, id, elo)).length === 1;
  }
  async forget(id: string) {
    await this.all('select club_forget($1)', id);
  }

  async getMatch(id: string) {
    if (!isId(id)) return null;
    return (await this.list(matchFrom, `${MATCH} where m.id = $1`, id))[0] ?? null;
  }
  async getMatchByCode(code: string) {
    return (await this.list(matchFrom, `${MATCH} where m.code = $1`, code))[0] ?? null;
  }
  listScheduled(from: string, to: string, viewerId: string) {
    return this.list(matchFrom, `${MATCH} where m.status = 'programado' and m.day between $1 and $2
      and (m.visibility = 'abierto' or exists (select 1 from club_match_players p where p.match_id = m.id and p.member_id = $3))
      order by m.day, m.time limit 500`, from, to, viewerId);
  }
  listForMember(memberId: string) {
    return this.list(matchFrom, `${MATCH} where m.id in (
      select match_id from club_match_players where member_id = $1 and active order by day desc limit 200) order by m.day, m.time`, memberId);
  }
  listInReview() {
    return this.list(matchFrom, `${MATCH} where m.status = 'en_revision' order by m.review_at`);
  }
  listDue(now: number, limit: number) {
    return this.list(matchFrom, `${MATCH} where m.next_at <= $1 order by m.next_at limit $2`, iso(now), limit);
  }
  async courtsTaken(day: string) {
    const found = await this.all(`select time, array_agg(court_number order by court_number) as courts from club_matches
      where day = $1 and court_state = 'reservada' and status <> 'cancelado' group by time`, day);
    return Object.fromEntries(found.map((r) => [String(r.time), r.courts as number[]]));
  }
  async commit(change: Commit) {
    const [row] = await this.all('select club_commit($1::jsonb) as r', JSON.stringify(commitPayload(change)));
    return row.r as CommitResult;
  }

  levelsOf(memberId: string, limit: number) {
    return this.list(levelFrom, `${LEVEL} where member_id = $1 order by created_at desc limit $2`, memberId, limit);
  }
  async levelsIn(matchIds: ReadonlyArray<string>) {
    return matchIds.length === 0 ? [] : this.list(levelFrom, `${LEVEL} where match_id = any($1::uuid[])`, [...matchIds]);
  }

  listNotices(memberId: string, limit: number) {
    return this.list(noticeFrom,
      'select to_jsonb(n) as r from club_notices n where member_id = $1 order by created_at desc limit $2', memberId, limit);
  }
  async countUnread(memberId: string) {
    const [row] = await this.all('select count(*)::int as n from club_notices where member_id = $1 and read_at is null', memberId);
    return Number(row.n);
  }
  async markRead(memberId: string, id: string) {
    await this.all(
      `update club_notices set read_at = now() where member_id = $1 and read_at is null and ($2 = 'todos' or id::text = $2)`, memberId, id);
  }
  async addNotice({ to, kind, text, href, mail }: NoticeDraft, force: boolean) {
    await this.all(`insert into club_notices (member_id, kind, text, href, mail_state)
      select id, $2, $3, $4, case when $5::boolean and ($6::boolean or mail) and email is not null then 'pendiente' else 'no' end
      from club_members where id = $1 and status <> 'borrado'`, to, kind, text, href, mail, force);
  }
  async claimMail(limit: number) {
    return (await this.all('select * from club_claim_mail($1)', limit)) as unknown as OutgoingMail[];
  }
  async mailDone(id: string, state: MailState) {
    await this.all('update club_notices set mail_state = $2 where id = $1', id, state);
  }

  async getHours() {
    const [row] = await this.all(`select value from club_settings where key = 'horas'`);
    return Array.isArray(row?.value) ? (row.value as string[]) : DEFAULT_HOURS;
  }
  async setHours(hours: ReadonlyArray<string>) {
    await this.all(`insert into club_settings (key, value) values ('horas', $1::jsonb)
      on conflict (key) do update set value = excluded.value`, JSON.stringify(hours));
  }

  async savePhoto(memberId: string, webp: Uint8Array) {
    await this.all(`insert into club_photos (member_id, webp) values ($1, $2)
      on conflict (member_id) do update set webp = excluded.webp`, memberId, Buffer.from(webp));
    return String(Date.now());
  }
  async readPhoto(memberId: string) {
    const [row] = await this.all('select webp from club_photos where member_id = $1', memberId);
    return row ? new Uint8Array(row.webp as Uint8Array) : null;
  }
  async deletePhoto(memberId: string) {
    await this.all('delete from club_photos where member_id = $1', memberId);
  }

  async purge(now: number) {
    return (await this.all('select club_purge($1) as id', iso(now))).map((r) => String(r.id));
  }
}
