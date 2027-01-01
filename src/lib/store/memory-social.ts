import { ABSENCE_KEPT_MS, type Absence } from '@/lib/domain/absences';
import type { Availability, SlotKey } from '@/lib/domain/availability';
import { isPlayer, type Match } from '@/lib/domain/match';
import type { Member, SocialStore } from './types';

type Pair = Readonly<{ from: string; to: string }>;
type Source = Readonly<{
  matches: () => ReadonlyArray<Match>;
  members: () => ReadonlyArray<Member>;
  heard: (id: string, since: number) => number;
}>;
const without = (list: ReadonlyArray<Pair>, from: string, to: string) => list.filter((p) => p.from !== from || p.to !== to);

export class MemorySocial implements SocialStore {
  private availability: Readonly<Record<string, Availability>> = {};
  private saved: ReadonlyArray<Pair> = [];
  private muted: ReadonlyArray<Pair> = [];
  private absences: ReadonlyArray<Absence> = [];

  constructor(private readonly source: Source) {}

  async getAvailability(id: string): Promise<Availability> { return this.availability[id] ?? { on: false, slots: [] }; }
  async setAvailability(id: string, value: Availability) { this.availability = { ...this.availability, [id]: value }; }
  async seekers(slot: SlotKey, day: string, since: number) {
    const busy = (id: string) => this.source.matches().some((m) => m.day === day && m.status !== 'cancelado' && isPlayer(m, id));
    return this.source.members()
      .filter((m) => m.status === 'aprobado' && m.elo !== null && !busy(m.id))
      .filter((m) => this.availability[m.id]?.on && this.availability[m.id].slots.includes(slot))
      .map((member) => ({ member, heard: this.source.heard(member.id, since) }));
  }

  async companions(id: string) { return this.saved.filter((p) => p.from === id).map((p) => p.to); }
  async addCompanions(id: string, ids: ReadonlyArray<string>) {
    const mine = await this.companions(id);
    this.saved = [...this.saved, ...ids.filter((to) => !mine.includes(to)).map((to) => ({ from: id, to }))];
  }
  async removeCompanion(id: string, other: string) { this.saved = without(this.saved, id, other); }
  async partners(id: string, limit: number) {
    const played = this.source.matches().filter((m) => !['programado', 'cancelado'].includes(m.status) && isPlayer(m, id));
    const others = played.toSorted((a, b) => b.day.localeCompare(a.day)).flatMap((m) => m.players.map((p) => p.memberId));
    return [...new Set(others)].filter((other) => other !== id).slice(0, limit);
  }
  async playedWith(id: string, ids: ReadonlyArray<string>) {
    const played = this.source.matches().filter((m) => !['programado', 'cancelado'].includes(m.status) && isPlayer(m, id));
    return ids.filter((other) => other !== id && played.some((m) => isPlayer(m, other)));
  }

  async mutes(id: string) { return this.muted.filter((p) => p.from === id).map((p) => p.to); }
  async mutedBy(id: string, ids: ReadonlyArray<string>) {
    return this.muted.filter((p) => p.to === id && ids.includes(p.from)).map((p) => p.from);
  }
  async setMute(id: string, other: string, on: boolean) {
    this.muted = [...without(this.muted, id, other), ...(on ? [{ from: id, to: other }] : [])];
  }
  async invitesSince(id: string, since: number) {
    return this.source.matches().flatMap((m) => m.invites).filter((i) => i.by === id && i.at >= since).length;
  }

  async hopefulFor(id: string) {
    return this.source.matches()
      .filter((m) => m.status === 'programado')
      .filter((m) => m.waiting.some((w) => w.memberId === id) || m.invites.some((i) => i.memberId === id && !i.muted))
      .sort((a, b) => `${a.day}${a.time}`.localeCompare(`${b.day}${b.time}`));
  }
  async repeatOf(matchId: string) {
    return this.source.matches().find((m) => m.repeatOf === matchId && m.status !== 'cancelado') ?? null;
  }

  async reportAbsences(matchId: string, by: string, ids: ReadonlyArray<string>, matchStart: number) {
    const known = this.absences.filter((a) => a.matchId === matchId);
    const isDismissed = (id: string) => known.some((a) => a.memberId === id && a.dismissed);
    this.absences = [
      ...this.absences.filter((a) => a.matchId !== matchId || a.by !== by || a.dismissed),
      ...ids.filter((id) => !known.some((a) => a.memberId === id && a.by === by && a.dismissed)).map((memberId) => ({ matchId, memberId, by, matchStart, dismissed: isDismissed(memberId) })),
    ];
  }
  async absencesBy(id: string) { return this.absences.filter((a) => a.by === id); }
  async absencesOf(since: number, id?: string) {
    return this.absences.filter((a) => a.matchStart >= since && (!id || a.memberId === id)).toSorted((a, b) => b.matchStart - a.matchStart);
  }
  async dismissAbsence(matchId: string, id: string) {
    this.absences = this.absences.map((a) => (a.matchId === matchId && a.memberId === id ? { ...a, dismissed: true } : a));
  }

  forget(id: string): void {
    this.availability = Object.fromEntries(Object.entries(this.availability).filter(([key]) => key !== id));
    this.saved = this.saved.filter((p) => p.from !== id && p.to !== id);
    this.muted = this.muted.filter((p) => p.from !== id && p.to !== id);
    this.absences = this.absences.filter((a) => a.memberId !== id && a.by !== id);
  }
  purge(now: number): void {
    this.absences = this.absences.filter((a) => a.matchStart >= now - ABSENCE_KEPT_MS);
  }
}
