import { beforeEach, describe, expect, it } from 'vitest';
import type { CompetitionState } from '@/lib/domain/competition/types';
import { Club, MONDAY } from '@/lib/service/__tests__/competition-helpers';
import { instant } from '@/lib/domain/time';
import * as admin from '@/lib/service/competition-admin';
import * as dates from '@/lib/service/fixtures';
import { settleDue } from '@/lib/service/matches';
import * as pairs from '@/lib/service/pairs';
import { cardOf, entryOf, myLine, proposalTasks, sectionOf, tasksOf } from '../summary';
import { currentFixture, decisionsOf, memberIds, myPair, proposalsFor, roundsOf, tablesOf } from '../view';

let club: Club;
beforeEach(() => { club = new Club(); });

async function look(s: CompetitionState, viewer: { id: string; isAdmin: boolean }) {
  const people = new Map((await club.store.getMembers(memberIds(s))).map((m) => [m.id, m]));
  const ids = s.fixtures.flatMap((f) => f.matchId ?? []);
  const matches = new Map((await club.store.competitions.matches(ids)).map((m) => [m.id, m]));
  return { people, viewer, matches, now: club.now };
}

describe('día y hora de un cruce pendiente', () => {
  it('solo salen para los cuatro y los administradores', async () => {
    const id = await club.playing('liga');
    const f = await club.firstOpen(id);
    const [me, , rival] = await club.players(id, f);
    const m = await dates.proposeDate(club.deps, me, id, f.id, { day: '2027-01-06', time: '19:30' });
    const s = await club.state(id);
    const others = memberIds(s).filter((x) => !m.fixture?.teams.a.includes(x) && !m.fixture?.teams.b.includes(x));
    const seen = async (who: string, isAdmin = false) => roundsOf(s, await look(s, { id: who, isAdmin }));
    const find = (rounds: Awaited<ReturnType<typeof seen>>) => rounds[0].fixtures.find((x) => x.id === f.id);

    expect(find(await seen(rival))?.date).toMatchObject({ matchId: m.id, when: 'miércoles 6, 19:30', answer: 'tuya' });
    expect(find(await seen(me))?.date?.answer).toBe('otros');
    expect(find(await seen('admin', true))?.date?.matchId).toBe(m.id);
    const outside = await seen(others[0]);
    expect(find(outside)).toMatchObject({ state: 'Con fecha', date: null });
    expect(JSON.stringify(outside)).not.toMatch(new RegExp(`${m.id}|19:30|miércoles`));
  });
});

describe('inscripción', () => {
  it('dice a cada quien cómo va su pareja y solo da el enlace a quien lo creó', async () => {
    const id = await club.create('liga', { maxPairs: 4 });
    await club.enroll(id, 5);
    for (const x of ['x', 'y']) await club.member(x);
    await club.store.social.addCompanions('y', ['x']);
    const code = (await pairs.inviteByLink(club.deps, 'x', id)).pairs.at(-1)?.inviteCode;
    const s = await pairs.proposePair(club.deps, 'y', id, 'x').catch(() => club.state(id));
    const { people } = await look(s, { id: 'x', isAdmin: false });
    expect(myPair(s, people, 'a1')?.text).toBe('Estáis inscritos.');
    expect(myPair(s, people, 'b5')?.text).toBe('Sois la 1.ª pareja en reserva.');
    expect(myPair(s, people, 'x')).toMatchObject({ status: 'enlace', code });
    expect(myPair(s, people, 'z')).toBeNull();
    expect(cardOf(s, club.now, people, 'a1')).toMatchObject({ line: 'Inscripción hasta el 28 de diciembre', pairs: '4 de 4 parejas', mine: true });
  });

  it('enseña la propuesta a quien la recibe', async () => {
    const id = await club.create('liga');
    for (const x of ['x', 'y']) await club.member(x);
    await club.store.social.addCompanions('x', ['y']);
    const s = await pairs.proposePair(club.deps, 'x', id, 'y');
    const { people } = await look(s, { id: 'y', isAdmin: false });
    expect(proposalsFor(s, people, 'y')).toEqual([{ pairId: s.pairs[0].id, by: 'X E.' }]);
    expect(myPair(s, people, 'x')?.text).toBe('Esperando a que Y E. acepte.');
  });
});

describe('en juego', () => {
  it('tareas, tabla y decisiones', async () => {
    const id = await club.playing('liga', 5);
    const s = await club.state(id);
    const player = memberIds(s).find((x) => currentFixture(s, x)?.round === 1) ?? '';
    expect(tasksOf([s], [], player)).toEqual([expect.objectContaining({ text: 'Pon fecha a tu cruce', href: `/app/competiciones/${id}` })]);
    expect([myLine(s, player, club.now), myLine(s, 'ajeno', club.now)]).toEqual(['Tu cruce: ronda 1, sin fecha', 'En juego: ronda 1']);
    const f = currentFixture(s, player);
    if (!f) throw new Error('sin cruce');
    const four = await club.players(id, f);
    const m = await dates.proposeDate(club.deps, player, id, f.id, { day: '2027-01-06', time: '19:30' });
    const dated = await club.state(id);
    expect(myLine(dated, player, club.now)).toBe('Tu cruce: ronda 1, con fecha');
    const rival = four.find((x) => x !== player) ?? '';
    expect(tasksOf([dated], [m], rival)[0]).toMatchObject({ text: 'Contesta a la fecha propuesta', href: `/app/partidos/${m.id}`, title: 'Copa de Pádel Náutico · propuesta: miércoles 6, 19:30' });
    expect(tasksOf([dated], [m], player)).toEqual([]);

    const sources = await look(dated, { id: player, isAdmin: false });
    const [table] = tablesOf(dated, sources.people, player);
    expect([table.name, table.rows.length, table.rows.filter((r) => r.pair.mine).length]).toEqual([null, 5, 1]);

    club.at('2027-01-11', '09:00');
    await settleDue(club.deps);
    const late = await club.state(id);
    const pending = decisionsOf(late, await look(late, { id: player, isAdmin: true }));
    expect(pending.length).toBeGreaterThan(1);
    expect(pending.map((d) => d.fixture.due).filter(Boolean)).toEqual([]);
    expect(pending.filter((d) => d.blocked === 'Juegas este cruce. Tiene que decidir otro administrador.')).toHaveLength(1);
  });

  it('el cuadro nombra las rondas y dice quién pasa', async () => {
    const id = await club.playing('torneo', 6);
    const s = await club.state(id);
    const rounds = roundsOf(s, await look(s, { id: 'a1', isAdmin: false }));
    expect(rounds.map((r) => [r.name, r.fixtures.length])).toEqual([['Cuartos', 4], ['Semifinales', 2], ['Final', 1]]);
    expect(rounds[0].fixtures.filter((f) => f.bye)).toHaveLength(2);
    expect(rounds[2].fixtures[0]).toMatchObject({ state: 'Por decidir', sides: [{ text: 'Por decidir' }, { text: 'Por decidir' }] });
  });
});

it('la fila de Partidos sale siempre y destaca si hay algo abierto o en juego', async () => {
  const id = await club.create('liga');
  const s = await club.state(id);
  expect(entryOf([s], club.now)).toEqual({ href: `/app/competiciones/${id}`, text: 'Copa de Pádel Náutico · Inscripción hasta el 28 de diciembre', live: true });
  expect(entryOf([s, s], club.now)).toMatchObject({ href: '/app/competiciones', text: expect.stringMatching(/ · y 1 más$/) });
  club.at('2026-12-29');
  expect(sectionOf(s, club.now)).toBe('en_juego');
  const gone = await admin.cancelAll(club.deps, 'admin', id, 'No hay parejas.');
  expect([entryOf([gone], club.now), sectionOf(gone, club.now)]).toEqual([{ href: '/app/competiciones', text: 'Torneos y liga', live: false }, 'terminada']);
  expect(entryOf([], club.now).live).toBe(false);
  expect(MONDAY > '2026-12-29').toBe(true);
});

it('una propuesta de pareja sale en «Te toca a ti» mientras se pueda aceptar', async () => {
  const id = await club.create('liga');
  for (const x of ['x', 'y']) await club.member(x);
  await club.store.social.addCompanions('x', ['y']);
  const s = await pairs.proposePair(club.deps, 'x', id, 'y');
  expect(proposalTasks([s], club.now, 'y', [])).toEqual([
    { id: s.pairs[0].id, href: `/app/competiciones/${id}`, text: 'Te proponen jugar en pareja', title: 'Copa de Pádel Náutico · hasta el 28 de diciembre', until: instant('2026-12-29', '00:00'), answer: true, match: null },
  ]);
  expect(proposalTasks([s], club.now, 'x', [])).toEqual([]);
  expect(proposalTasks([s], club.now, 'y', ['x'])).toEqual([]);
  club.at('2026-12-29', '00:00');
  expect(proposalTasks([s], club.now, 'y', [])).toEqual([]);
});

it('en una competición cancelada ya no se ofrece poner fecha', async () => {
  const id = await club.playing('liga');
  const f = await club.firstOpen(id);
  const [me] = await club.players(id, f);
  const s = await admin.cancelAll(club.deps, 'admin', id, 'Obras.');
  const shown = roundsOf(s, await look(s, { id: me, isAdmin: false })).flatMap((r) => r.fixtures);
  expect(shown.some((x) => x.canPropose || x.due !== null)).toBe(false);
});

it('el límite solo sale mientras el cruce está por jugar', async () => {
  const id = await club.playing('liga');
  const f = await club.firstOpen(id);
  const s = await club.state(id);
  const dueWith = async (patch: Partial<typeof f>) => {
    const next = { ...s, fixtures: s.fixtures.map((x) => (x.id === f.id ? { ...x, ...patch } : x)) };
    return roundsOf(next, await look(next, { id: 'a1', isAdmin: false })).flatMap((r) => r.fixtures).find((x) => x.id === f.id)?.due;
  };
  expect(await dueWith({})).toMatch(/enero/);
  expect(await dueWith({ status: 'con_fecha' })).toMatch(/enero/);
  expect(await dueWith({ status: 'con_fecha', reported: true })).toBeNull();
  expect(await dueWith({ status: 'por_decidir' })).toBeNull();
  club.at(f.deadline, '23:59');
  expect(await dueWith({ status: 'con_fecha' })).toMatch(/enero/);
  club.at('2027-01-20');
  expect(await dueWith({ status: 'con_fecha' })).toBeNull();
});
