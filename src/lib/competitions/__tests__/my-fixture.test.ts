import { beforeEach, describe, expect, it } from 'vitest';
import type { CompetitionState } from '@/lib/domain/competition/types';
import { Club } from '@/lib/service/__tests__/competition-helpers';
import * as dates from '@/lib/service/fixtures';
import * as matches from '@/lib/service/matches';
import * as pairs from '@/lib/service/pairs';
import { currentRoundText, fixtureView, memberIds, otherPairText, ownTablesFirst, roundHref, roundsOf, seeRoundText, type TableView } from '../view';

let club: Club;
beforeEach(() => { club = new Club(); });

async function look(s: CompetitionState, viewer: { id: string; isAdmin: boolean }) {
  const people = new Map((await club.store.getMembers(memberIds(s))).map((m) => [m.id, m]));
  const list = await club.store.competitions.matches(s.fixtures.flatMap((f) => f.matchId ?? []));
  return { people, viewer, matches: new Map(list.map((m) => [m.id, m])), now: club.now };
}

describe('en qué punto está la fecha de un cruce', () => {
  it('distingue sin fecha, falta tu respuesta, faltan los demás y confirmada', async () => {
    const id = await club.playing('liga');
    const f = await club.firstOpen(id);
    const [me, partner, rival, other] = await club.players(id, f);
    const seen = async (who: string, isAdmin = false) => {
      const s = await club.state(id);
      const now = s.fixtures.find((x) => x.id === f.id) ?? f;
      return fixtureView(s, now, await look(s, { id: who, isAdmin }));
    };
    expect(await seen(me)).toMatchObject({ state: 'Sin fecha', date: null, canPropose: true });

    const m = await dates.proposeDate(club.deps, me, id, f.id, { day: '2027-01-06', time: '19:30' });
    await dates.acceptDate(club.deps, partner, m.id);
    expect((await seen(rival)).date).toMatchObject({ answer: 'tuya', text: 'Pendiente de tu respuesta', missing: `También falta por contestar ${other.toUpperCase()} E.` });
    expect((await seen(me)).date).toMatchObject({ answer: 'otros', text: 'Pendiente de respuesta de los demás' });
    expect((await seen(me)).date?.missing).toMatch(/^Faltan por contestar .+ [ye] .+\.$/);
    expect((await seen('admin', true)).date).toMatchObject({ answer: 'otros', text: 'Pendiente de respuesta' });

    await dates.acceptDate(club.deps, rival, m.id);
    expect((await seen(me)).date?.missing).toBe(`Falta por contestar ${other.toUpperCase()} E.`);
    await dates.acceptDate(club.deps, other, m.id);
    expect((await seen(me)).date).toMatchObject({ answer: 'completa', text: 'Fecha confirmada', missing: null });

    club.at('2027-01-06', '21:30');
    await matches.settleDue(club.deps);
    expect((await seen(me)).date?.text).toBe('Falta el resultado');
  });

  it('quien no lo juega no ve quién falta ni si está confirmada', async () => {
    const id = await club.playing('liga');
    const f = await club.firstOpen(id);
    const { match } = await club.dated(id, f);
    const s = await club.state(id);
    const outsider = memberIds(s).find((x) => !match.fixture?.teams.a.includes(x) && !match.fixture?.teams.b.includes(x)) ?? '';
    const shown = roundsOf(s, await look(s, { id: outsider, isAdmin: false })).flatMap((r) => r.fixtures).find((x) => x.id === f.id);
    expect(shown).toMatchObject({ state: 'Con fecha', date: null });
    expect(JSON.stringify(shown)).not.toMatch(/confirmada|contestar|respuesta/i);
  });
});

describe('rondas', () => {
  it('la ronda en curso y el enlace a una ronda se leen bien en liga y en torneo', async () => {
    expect(currentRoundText(await club.state(await club.playing('liga')))).toBe('Ronda en curso · 1');
    club = new Club();
    expect(currentRoundText(await club.state(await club.playing('torneo')))).toBe('Ronda en curso · Semifinales');
    expect(['Ronda 4', 'Final', 'Semifinales', 'Cuartos', 'Octavos'].map(seeRoundText))
      .toEqual(['Ver la ronda 4', 'Ver la final', 'Ver las semifinales', 'Ver los cuartos', 'Ver los octavos']);
    expect(roundHref('abc', 4)).toBe('/app/competiciones/abc?ronda=4#cruces');
  });

  it('solo la final de un torneo tiene campeones', async () => {
    const cup = await club.playing('torneo', 4);
    const s = await club.state(cup);
    const labels = roundsOf(s, await look(s, { id: 'a1', isAdmin: false })).map((r) => r.fixtures[0].champions);
    expect(labels).toEqual([null, 'Campeones']);
    const women = { ...s, competition: { ...s.competition, kind: 'femenino' as const } };
    expect(roundsOf(women, await look(s, { id: 'a1', isAdmin: false })).at(-1)?.fixtures[0].champions).toBe('Campeonas');
    club = new Club();
    const league = await club.state(await club.playing('liga'));
    expect(roundsOf(league, await look(league, { id: 'a1', isAdmin: false })).flatMap((r) => r.fixtures).some((f) => f.champions)).toBe(false);
  });
});

it('la tabla del grupo de quien mira va antes de los cruces; sin grupo propio, van todas', () => {
  const table = (name: string, mine: boolean): TableView => ({
    name,
    rows: [{
      pair: { id: name, names: ['Uno', 'Dos'], mine, retired: false },
      position: 1, played: 0, won: 0, drawn: 0, lost: 0, sets: '0-0', games: '0-0', points: 0, byDraw: false,
    }],
  });
  const [a, b, c] = [table('Grupo A', false), table('Grupo B', true), table('Grupo C', false)];
  expect(ownTablesFirst([a, b, c])).toEqual({ first: [b], rest: [a, c] });
  expect(ownTablesFirst([a, c])).toEqual({ first: [a, c], rest: [] });
});

/** Lo que dice «Elegir otra pareja» tiene que ser lo que pasa. */
it('proponer a otra persona mantiene la propuesta recibida, impide aceptarla y, si aceptan la nueva, la descarta', async () => {
  const id = await club.create('liga');
  for (const x of ['x', 'y', 'z']) await club.member(x);
  await club.store.social.addCompanions('x', ['y']);
  const received = (await pairs.proposePair(club.deps, 'x', id, 'y')).pairs[0].id;
  const statusOf = (s: CompetitionState) => s.pairs.find((p) => p.id === received)?.status;

  const sent = await pairs.inviteByLink(club.deps, 'y', id);
  const own = sent.pairs.at(-1);
  expect(statusOf(sent)).toBe('propuesta');
  await expect(pairs.acceptPair(club.deps, 'y', id, received)).rejects.toThrow('Ya estás en otra pareja');
  expect(statusOf(await pairs.joinByLink(club.deps, 'z', id, own?.inviteCode ?? ''))).toBe('retirada');

  expect(otherPairText(['X E.'])).toContain('la propuesta de X E. se mantiene');
  expect(otherPairText(['X E.', 'W E.'])).toContain('las propuestas que has recibido se mantienen');
});
