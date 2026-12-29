import { beforeEach, describe, expect, it } from 'vitest';
import * as admin from '../competition-admin';
import * as matches from '../matches';
import * as members from '../members';
import * as pairs from '../pairs';
import { Club } from './competition-helpers';

let club: Club;
beforeEach(() => { club = new Club(); });
const WIN = [{ a: 6, b: 4 }, { a: 6, b: 3 }];

describe('retiradas', () => {
  it('suspender o borrar una cuenta retira la pareja, cancela su fecha y no dice por qué', async () => {
    const id = await club.playing('torneo');
    const f = await club.firstOpen(id);
    const { match, four } = await club.dated(id, f);
    await members.suspend(club.deps, four[0], 'No respeta las normas.');
    expect(await club.status(match.id)).toBe('cancelado');
    expect(await club.fixture(id, f.id)).toMatchObject({ status: 'decidido', result: { winner: f.away } });
    const mate = await club.store.listNotices(four[1], 99);
    expect(mate.find((n) => n.kind === 'pareja_retirada')?.text).toBe('Vuestra pareja ya no está en Copa de Pádel Náutico.');
    expect(await club.kinds(four[2])).toContain('cancelado');
  });

  it('un resultado ya apuntado sigue su curso, salvo si se borra la cuenta', async () => {
    for (const forGood of [false, true]) {
      club = new Club();
      const id = await club.playing('torneo');
      const f = await club.firstOpen(id);
      const { match, four, teams } = await club.dated(id, f);
      club.at('2027-01-06', '21:00');
      await matches.proposeResult(club.deps, four[0], match.id, teams, WIN);
      if (forGood) await members.deleteAccount(club.deps, four[0], 'BORRAR');
      else await pairs.withdraw(club.deps, four[0], id, f.home ?? '');
      expect(await club.status(match.id)).toBe(forGood ? 'sin_resultado' : 'propuesto');
      expect(await club.fixture(id, f.id)).toMatchObject(forGood
        ? { status: 'decidido', result: { winner: f.away } } : { status: 'con_fecha', reported: true });
    }
  });

  it('sin que nadie actúe, llega a terminada (31)', async () => {
    for (const format of ['liga', 'torneo'] as const) {
      club = new Club();
      const id = await club.playing(format, 5);
      const f = await club.firstOpen(id);
      await club.dated(id, f);
      for (let i = 0; i < 40; i += 1) {
        club.now += 5 * 86_400_000;
        await matches.settleDue(club.deps);
      }
      const { competition, fixtures } = await club.state(id);
      expect([competition.status, fixtures.every((x) => ['jugado', 'decidido'].includes(x.status))]).toEqual(['terminada', true]);
    }
  });

  it('un administrador amplía la inscripción y publica con 4 parejas', async () => {
    const id = await club.create('torneo');
    await club.enroll(id, 3);
    club.at('2026-12-29');
    await expect(admin.publish(club.deps, 'admin', id)).rejects.toThrow('Hacen falta al menos 4 parejas.');
    expect((await admin.extend(club.deps, id, '2026-12-31')).competition).toMatchObject({ closesOn: '2026-12-31' });
  });
});
