import type { SupabaseClient } from '@supabase/supabase-js';
import type { NoticeDraft } from '@/lib/domain/match';
import { commitPayload, levelFrom, matchFrom, memberFrom, memberPatchRow, memberRow, noticeFrom } from './rows';
import {
  DEFAULT_HOURS,
  type Commit, type CommitResult, type Member, type MemberPatch, type MemberStatus, type MailState, type OutgoingMail, type Store,
} from './types';
import { searchWords } from './search';

const MATCH = '*, club_match_players(*)';
const PHOTOS = 'club-fotos';
const iso = (ms: number): string => new Date(ms).toISOString();

type Reply<T> = Readonly<{ data: T | null; error: { message: string } | null }>;

function read<T>(what: string, { data, error }: Reply<T>): T | null {
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
}
const rows = (what: string, reply: Reply<unknown[]>) => (read(what, reply) ?? []) as Record<string, unknown>[];

/** Usa la clave de servicio: solo se crea en el servidor y siempre después de comprobar quién pide. */
export class SupabaseStore implements Store {
  constructor(private readonly db: SupabaseClient) {}

  async getMember(id: string) {
    const row = read('socio', await this.db.from('club_members').select('*').eq('id', id).maybeSingle());
    return row ? memberFrom(row) : null;
  }
  async getMembers(ids: ReadonlyArray<string>) {
    if (ids.length === 0) return [];
    return rows('socios', await this.db.from('club_members').select('*').in('id', [...new Set(ids)])).map(memberFrom);
  }
  async membersByEmail(emails: ReadonlyArray<string>) {
    if (emails.length === 0) return [];
    return rows('administradores', await this.db.from('club_members').select('*').in('email', [...emails])).map(memberFrom);
  }
  async membersByStatus(status: MemberStatus) {
    return rows('socios', await this.db.from('club_members').select('*').eq('status', status)
      .order('requested_at').limit(200)).map(memberFrom);
  }
  async searchMembers(text: string) {
    const base = this.db.from('club_members').select('*').neq('status', 'borrado');
    const query = searchWords(text).reduce((q, w) => q.like('search', `%${w}%`), base);
    return rows('buscar socios', await query.order('first_name').limit(50)).map(memberFrom);
  }
  async numbersInUse(numbers: ReadonlyArray<string>) {
    if (numbers.length === 0) return {};
    const found = rows('números', await this.db.from('club_members').select('member_number').in('member_number', [...numbers]));
    return found.reduce<Record<string, number>>((acc, r) => {
      const n = String(r.member_number);
      return { ...acc, [n]: (acc[n] ?? 0) + 1 };
    }, {});
  }
  async insertMember(member: Member) {
    const { error } = await this.db.from('club_members').insert(memberRow(member));
    if (error?.code === '23505') return false;
    read('alta', { data: null, error });
    return true;
  }
  async updateMember(id: string, from: ReadonlyArray<MemberStatus>, patch: MemberPatch) {
    return rows('cambiar socio', await this.db.from('club_members').update(memberPatchRow(patch))
      .eq('id', id).in('status', [...from]).select('id')).length === 1;
  }
  async setInitialElo(id: string, elo: number) {
    return rows('nivel inicial', await this.db.from('club_members').update({ elo })
      .eq('id', id).eq('rated', 0).in('status', ['pendiente', 'aprobado']).select('id')).length === 1;
  }
  async forget(id: string) {
    await this.deletePhoto(id);
    await this.deleteOldPhotos(id);
    read('borrar datos', await this.db.rpc('club_forget', { p_id: id }));
    const { error } = await this.db.auth.admin.deleteUser(id);
    if (error && error.status !== 404) throw new Error(`borrar acceso: ${error.message}`);
  }

  /** Fotos de la app anterior. Si quedan, además, no deja borrar el acceso. */
  private async deleteOldPhotos(id: string) {
    const old = this.db.storage.from('avatars');
    const { data, error } = await old.list(id);
    if (error) throw new Error(`fotos antiguas: ${error.message}`);
    if (data.length === 0) return;
    const { error: failed } = await old.remove(data.map((f) => `${id}/${f.name}`));
    if (failed) throw new Error(`fotos antiguas: ${failed.message}`);
  }

  async getMatch(id: string) {
    const row = read('partido', await this.db.from('club_matches').select(MATCH).eq('id', id).maybeSingle());
    return row ? matchFrom(row) : null;
  }
  async getMatchByCode(code: string) {
    const row = read('partido', await this.db.from('club_matches').select(MATCH).eq('code', code).maybeSingle());
    return row ? matchFrom(row) : null;
  }
  async listScheduled(from: string, to: string, viewerId: string) {
    const found = rows('partidos', await this.db.from('club_matches').select(MATCH)
      .eq('status', 'programado').gte('day', from).lte('day', to).order('day').order('time').limit(500)).map(matchFrom);
    return found.filter((m) => m.visibility === 'abierto' || m.players.some((p) => p.memberId === viewerId));
  }
  async listForMember(memberId: string) {
    const mine = rows('mis partidos', await this.db.from('club_match_players').select('match_id')
      .eq('member_id', memberId).eq('active', true).order('day', { ascending: false }).limit(200));
    if (mine.length === 0) return [];
    return rows('mis partidos', await this.db.from('club_matches').select(MATCH)
      .in('id', mine.map((r) => String(r.match_id))).order('day').order('time')).map(matchFrom);
  }
  async listInReview() {
    return rows('revisión', await this.db.from('club_matches').select(MATCH)
      .eq('status', 'en_revision').order('review_at')).map(matchFrom);
  }
  async listDue(now: number, limit: number) {
    return rows('plazos', await this.db.from('club_matches').select(MATCH)
      .lte('next_at', iso(now)).order('next_at').limit(limit)).map(matchFrom);
  }
  async courtsTaken(day: string) {
    const found = rows('pistas', await this.db.from('club_matches').select('time, court_number')
      .eq('day', day).eq('court_state', 'reservada').neq('status', 'cancelado'));
    return found.reduce<Record<string, number[]>>((acc, r) => {
      const time = String(r.time);
      return { ...acc, [time]: [...(acc[time] ?? []), Number(r.court_number)] };
    }, {});
  }
  async commit(change: Commit) {
    return read('guardar partido', await this.db.rpc('club_commit', { p: commitPayload(change) })) as CommitResult;
  }

  async levelsOf(memberId: string, limit: number) {
    return rows('niveles', await this.db.from('club_level_changes').select('*').eq('member_id', memberId)
      .order('created_at', { ascending: false }).limit(limit)).map(levelFrom);
  }
  async levelsIn(matchIds: ReadonlyArray<string>) {
    if (matchIds.length === 0) return [];
    return rows('niveles', await this.db.from('club_level_changes').select('*').in('match_id', [...matchIds])).map(levelFrom);
  }

  async listNotices(memberId: string, limit: number) {
    return rows('avisos', await this.db.from('club_notices').select('*').eq('member_id', memberId)
      .order('created_at', { ascending: false }).limit(limit)).map(noticeFrom);
  }
  async countUnread(memberId: string) {
    const { count, error } = await this.db.from('club_notices').select('id', { count: 'exact', head: true })
      .eq('member_id', memberId).is('read_at', null);
    read('avisos', { data: null, error });
    return count ?? 0;
  }
  async markRead(memberId: string, id: string) {
    const base = this.db.from('club_notices').update({ read_at: iso(Date.now()) })
      .eq('member_id', memberId).is('read_at', null);
    read('marcar avisos', await (id === 'todos' ? base : base.eq('id', id)));
  }
  async addNotice(draft: NoticeDraft, force: boolean) {
    const member = await this.getMember(draft.to);
    if (!member || member.status === 'borrado') return;
    const wantsMail = draft.mail && (force || member.mail) && Boolean(member.email);
    read('avisar', await this.db.from('club_notices').insert({
      member_id: draft.to, kind: draft.kind, text: draft.text, href: draft.href,
      mail_state: wantsMail ? 'pendiente' : 'no',
    }));
  }
  async claimMail(limit: number) {
    return (read('correos', await this.db.rpc('club_claim_mail', { p_limit: limit })) ?? []) as OutgoingMail[];
  }
  async mailDone(id: string, state: MailState) {
    read('correo', await this.db.from('club_notices').update({ mail_state: state }).eq('id', id));
  }

  async getHours() {
    const [row] = rows('horas', await this.db.from('club_settings').select('value').eq('key', 'horas'));
    return Array.isArray(row?.value) ? (row.value as string[]) : DEFAULT_HOURS;
  }
  async setHours(hours: ReadonlyArray<string>) {
    read('horas', await this.db.from('club_settings').upsert({ key: 'horas', value: hours }));
  }

  async savePhoto(memberId: string, webp: Uint8Array) {
    const { error } = await this.db.storage.from(PHOTOS)
      .upload(`${memberId}.webp`, webp, { contentType: 'image/webp', upsert: true });
    if (error) throw new Error(`foto: ${error.message}`);
    return String(Date.now());
  }
  async readPhoto(memberId: string) {
    const { data, error } = await this.db.storage.from(PHOTOS).download(`${memberId}.webp`);
    return error || !data ? null : new Uint8Array(await data.arrayBuffer());
  }
  async deletePhoto(memberId: string) {
    const { error } = await this.db.storage.from(PHOTOS).remove([`${memberId}.webp`]);
    if (error) throw new Error(`foto: ${error.message}`);
  }

  async purge(now: number) {
    return ((read('limpieza', await this.db.rpc('club_purge', { p_now: iso(now) })) ?? []) as unknown[]).map(String);
  }
}
