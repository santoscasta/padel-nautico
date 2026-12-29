/** Un club pequeño con una competición de parejas «an» y «bn». */
import type { CompetitionState, Fixture, Format } from '@/lib/domain/competition/types';
import { eloOf } from '@/lib/domain/level';
import { instant } from '@/lib/domain/time';
import { MemoryStore } from '@/lib/store/memory-store';
import type { Member } from '@/lib/store/types';
import * as admin from '../competition-admin';
import type { Deps } from '../deps';
import * as dates from '../fixtures';
import * as pairs from '../pairs';

export const CLOSES = '2026-12-28';
export const MONDAY = '2027-01-04';

export class Club {
  now = instant('2026-12-24', '10:00');
  readonly store = new MemoryStore(() => this.now);
  readonly deps: Deps = { store: this.store, now: () => this.now, adminEmails: ['admin@example.com', 'jefa@example.com'] };

  at(day: string, clock = '10:00'): void { this.now = instant(day, clock); }

  async member(id: string, patch: Partial<Member> = {}): Promise<void> {
    await this.store.insertMember({
      id, status: 'aprobado', role: 'socio', firstName: id.toUpperCase(), lastName: 'Ejemplo', memberNumber: id, gender: 'nd',
      email: `${id}@example.com`, elo: 1200, rated: 10, played: 10, won: 5, mail: true, photo: null, reason: null,
      requestedAt: this.now, decidedAt: this.now, ...patch,
    });
  }
  async create(format: Format, patch: Partial<Parameters<typeof admin.createCompetition>[2]> = {}): Promise<string> {
    for (const id of ['admin', 'jefa']) await this.member(id);
    const s = await admin.createCompetition(this.deps, 'admin', {
      format, name: 'Copa de Pádel Náutico', kind: 'todos', closesOn: CLOSES, startsOn: MONDAY, roundWeeks: 1, ...patch,
    });
    return s.competition.id;
  }
  /** La pareja 1 es la de más nivel. */
  async enroll(id: string, count: number): Promise<void> {
    for (let n = 1; n <= count; n += 1) {
      await this.member(`a${n}`, { elo: eloOf(50 - n) });
      await this.member(`b${n}`, { elo: eloOf(50 - n) });
      await this.store.social.addCompanions(`a${n}`, [`b${n}`]);
      const s = await pairs.proposePair(this.deps, `a${n}`, id, `b${n}`);
      this.now += 1000;
      await pairs.acceptPair(this.deps, `b${n}`, id, s.pairs.at(-1)?.id ?? '');
    }
  }
  async playing(format: Format, count = 4): Promise<string> {
    const id = await this.create(format);
    await this.enroll(id, count);
    this.at('2026-12-29');
    await admin.publish(this.deps, 'admin', id);
    this.at(MONDAY);
    return id;
  }
  async state(id: string): Promise<CompetitionState> {
    const s = await this.store.competitions.get(id);
    if (!s) throw new Error('no existe');
    return s;
  }
  async fixture(id: string, fixtureId: string): Promise<Fixture> {
    const f = (await this.state(id)).fixtures.find((x) => x.id === fixtureId);
    if (!f) throw new Error('no existe');
    return f;
  }
  async players(id: string, f: Fixture): Promise<readonly [string, string, string, string]> {
    const { pairs: all } = await this.state(id);
    const of = (pairId: string | null) => all.find((p) => p.id === pairId)?.players ?? [];
    return [...of(f.home), ...of(f.away)] as unknown as readonly [string, string, string, string];
  }
  async firstOpen(id: string): Promise<Fixture> {
    const f = (await this.state(id)).fixtures.find((x) => x.status === 'sin_fecha');
    if (!f) throw new Error('no hay');
    return f;
  }
  /** Propone fecha y aceptan los otros tres. */
  async dated(id: string, f: Fixture, day = '2027-01-06', time = '19:30') {
    const four = await this.players(id, f);
    const m = await dates.proposeDate(this.deps, four[0], id, f.id, { day, time });
    for (const p of four.slice(1)) await dates.acceptDate(this.deps, p, m.id);
    return { match: m, four, teams: { a: [four[0], four[1]], b: [four[2], four[3]] } as const };
  }
  async kinds(id: string): Promise<ReadonlyArray<string>> {
    return (await this.store.listNotices(id, 99)).map((n) => n.kind);
  }
  async status(matchId: string) { return (await this.store.getMatch(matchId))?.status; }
}
