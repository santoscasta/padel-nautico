import { beforeEach, describe, expect, it, vi } from 'vitest';
import { instant } from '@/lib/domain/time';
import * as admin from '../competition-admin';
import * as dates from '../fixtures';
import * as matches from '../matches';
import * as pairs from '../pairs';
import * as seats from '../seats';
import { proposalsFor } from '@/lib/competitions/view';
import { Club } from './competition-helpers';

let club: Club;
beforeEach(() => { club = new Club(); });
const WIN = [{ a: 6, b: 4 }, { a: 6, b: 3 }];
const TIE = [{ a: 6, b: 4 }, { a: 4, b: 6 }, { a: 3, b: 3 }];

describe('inscripción', () => {
  it('solo propone a compañeros guardados, y avisa a quien toca', async () => {
    const id = await club.create('liga');
    await club.enroll(id, 1);
    await club.member('x');
    await expect(pairs.proposePair(club.deps, 'x', id, 'a1')).rejects.toThrow('Elige a uno de tus compañeros');
    expect(await club.kinds('b1')).toEqual(['pareja_propuesta']);
    expect(await club.kinds('a1')).toEqual(['pareja_aceptada']);
    const [notice] = await club.store.listNotices('b1', 1);
    expect(notice).toMatchObject({ text: 'A1 E. te propone jugar en pareja: Copa de Pádel Náutico.', href: `/app/competiciones/${id}` });
  });

  it('el enlace vale para una sola persona y hasta el cierre', async () => {
    const id = await club.create('liga');
    for (const m of ['x', 'y', 'z', 'w']) await club.member(m);
    const link = async (who: string) => (await pairs.inviteByLink(club.deps, who, id)).pairs.at(-1)?.inviteCode ?? '';
    const code = await link('x');
    await expect(pairs.joinByLink(club.deps, 'x', id, code)).rejects.toThrow('Este enlace es para tu pareja');
    await pairs.joinByLink(club.deps, 'y', id, code);
    await expect(pairs.joinByLink(club.deps, 'z', id, code)).rejects.toThrow('Este enlace ya no sirve.');
    const late = await link('z');
    club.at('2026-12-29', '00:00');
    await expect(pairs.joinByLink(club.deps, 'w', id, late)).rejects.toThrow('La inscripción se cerró el lunes 28 de diciembre.');
  });

  it('una persona suspendida no puede aceptar ni ser aceptada', async () => {
    const id = await club.create('liga');
    for (const m of ['x', 'y']) await club.member(m);
    const code = (await pairs.inviteByLink(club.deps, 'x', id)).pairs[0].inviteCode ?? '';
    await club.store.updateMember('x', ['aprobado'], { status: 'suspendido' });
    await expect(pairs.joinByLink(club.deps, 'y', id, code)).rejects.toThrow('ya no está disponible');
  });

  it('no avisa a quien ha silenciado a esa persona, y no lo delata', async () => {
    const id = await club.create('liga');
    for (const m of ['x', 'y']) await club.member(m);
    await club.store.social.addCompanions('x', ['y']);
    await club.store.social.setMute('y', 'x', true);
    expect((await pairs.proposePair(club.deps, 'x', id, 'y')).pairs).toHaveLength(1);
    const s = await club.state(id);
    // Tampoco ve la propuesta, ni se entera de que se cancela.
    expect(proposalsFor(s, new Map(), 'y', await club.store.social.mutes('y'))).toEqual([]);
    await pairs.withdraw(club.deps, 'x', id, s.pairs[0].id);
    expect(await club.kinds('y')).toEqual([]);
  });

  it('si no puede jugar la otra persona, no dice por qué', async () => {
    const id = await club.create('liga', { kind: 'femenino' });
    await club.member('x', { gender: 'mujer' });
    await club.member('y', { gender: 'hombre' });
    await club.store.social.addCompanions('x', ['y']);
    await expect(pairs.proposePair(club.deps, 'x', id, 'y')).rejects.toThrow('Esa persona no puede jugar esta competición.');
  });

  it('avisa del cierre una vez y se cancela sola a los 7 días', async () => {
    const id = await club.create('liga');
    await club.enroll(id, 4);
    club.at('2026-12-29', '00:10');
    for (let i = 0; i < 2; i += 1) await matches.settleDue(club.deps);
    expect(await club.kinds('admin')).toEqual(['inscripcion_cerrada']);
    club.at('2027-01-05', '00:10');
    await matches.settleDue(club.deps);
    expect((await club.state(id)).competition.status).toBe('cancelada');
    expect(await club.kinds('a1')).toContain('competicion_cancelada');
  });
});

describe('poner fecha', () => {
  it('nace un privado con las parejas puestas donde solo entran los cuatro (27)', async () => {
    const id = await club.playing('liga');
    const f = await club.firstOpen(id);
    const [home, mate, rival, last] = await club.players(id, f);
    const m = await dates.proposeDate(club.deps, rival, id, f.id, { day: '2027-01-06', time: '19:30' });
    expect(m).toMatchObject({ visibility: 'privado', players: [{ memberId: rival, seat: 3 }], fixture: { teams: { a: [home, mate], b: [rival, last] } } });
    expect(await club.kinds(home)).toContain('fecha_propuesta');
    expect(await club.kinds(rival)).not.toContain('fecha_propuesta');

    await club.member('quinto');
    await expect(matches.joinMatch(club.deps, 'quinto', m.id, 4, m.code)).rejects.toThrow('No encontramos');
    await expect(dates.acceptDate(club.deps, 'quinto', m.id)).rejects.toThrow('No encontramos');
    expect(matches.canSee(m, { id: 'quinto', seesAll: false }, m.code)).toBe(false);
    await expect(matches.joinMatch(club.deps, home, m.id, 4, null)).rejects.toThrow('Tu plaza está al lado de tu pareja.');
    await dates.acceptDate(club.deps, home, m.id);
    await expect(matches.moveSeat(club.deps, home, m.id, 4)).rejects.toThrow('Tu plaza está al lado de tu pareja.');
    await expect(matches.openToAll(club.deps, rival, m.id, 'amplio', 'todos')).rejects.toThrow('En el partido de un cruce');
    await club.store.social.addCompanions(rival, ['quinto']);
    await expect(seats.inviteCompanions(club.deps, rival, m.id, ['quinto'])).rejects.toThrow();
    await expect(seats.waitForSeat(club.deps, 'quinto', m.id, m.code)).rejects.toThrow('No encontramos');
  });

  it('quien ya juega ese día no puede aceptar y ve el motivo (28)', async () => {
    const id = await club.playing('liga');
    const f = await club.firstOpen(id);
    const [me, , rival] = await club.players(id, f);
    await matches.createMatch(club.deps, rival, { day: '2027-01-06', time: '09:00', visibility: 'privado', range: 'cualquiera', kind: 'todos', court: null });
    const m = await dates.proposeDate(club.deps, me, id, f.id, { day: '2027-01-06', time: '19:30' });
    await expect(dates.acceptDate(club.deps, rival, m.id)).rejects.toThrow('Ya tienes un partido ese día.');
    await dates.refuseDate(club.deps, rival, m.id);
    expect(await club.status(m.id)).toBe('cancelado');
    expect(await club.fixture(id, f.id)).toMatchObject({ status: 'sin_fecha', matchId: null });
    expect(await club.kinds(me)).toContain('fecha_descartada');
    expect(await club.kinds(me)).not.toContain('cancelado');
    expect(await club.kinds(rival)).not.toContain('fecha_descartada');
  });

  it('dos propuestas a la vez dejan una sola fecha y ningún partido suelto', async () => {
    const id = await club.playing('liga');
    const f = await club.firstOpen(id);
    const [me, , rival] = await club.players(id, f);
    const race = await Promise.allSettled([me, rival].map((p) => dates.proposeDate(club.deps, p, id, f.id, { day: '2027-01-06', time: '19:30' })));
    expect(race.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const live = [...await club.store.listForMember(me), ...await club.store.listForMember(rival)];
    expect(live.map((m) => m.id)).toEqual([(await club.fixture(id, f.id)).matchId]);
    expect(await club.kinds(me)).not.toContain('cancelado');
  });

  it('una baja o llegar a la hora sin los cuatro cancela la fecha', async () => {
    const id = await club.playing('liga');
    const f = await club.firstOpen(id);
    const { match, four } = await club.dated(id, f);
    await matches.leaveMatch(club.deps, four[1], match.id);
    expect((await club.fixture(id, f.id)).status).toBe('sin_fecha');
    const again = await dates.proposeDate(club.deps, four[0], id, f.id, { day: '2027-01-07', time: '18:00' });
    club.at('2027-01-07', '18:01');
    await matches.settleDue(club.deps);
    expect(await club.status(again.id)).toBe('cancelado');
    expect((await club.fixture(id, f.id)).status).toBe('sin_fecha');
    expect((await club.kinds(four[0])).filter((k) => k === 'fecha_descartada')).toHaveLength(2);
  });

  it('respeta el límite y a quien juega el cruce, y sigue la hora si cambia', async () => {
    const id = await club.playing('liga');
    const f = await club.firstOpen(id);
    const [me] = await club.players(id, f);
    const propose = (who: string, day: string) => dates.proposeDate(club.deps, who, id, f.id, { day, time: '19:30' });
    await expect(propose(me, '2027-01-11')).rejects.toThrow('Elige un día hasta el domingo 10 de enero.');
    await expect(propose('admin', '2027-01-06')).rejects.toThrow('Solo pueden hacerlo quienes juegan el cruce.');
    const m = await propose(me, '2027-01-06');
    await expect(propose(me, '2027-01-07')).rejects.toThrow('Este cruce ya tiene una fecha propuesta.');
    await matches.changeTime(club.deps, me, m.id, '18:00');
    expect((await club.fixture(id, f.id)).matchAt).toBe(instant('2027-01-06', '18:00'));
  });
});

describe('resultado', () => {
  it('mueve el nivel y la tabla una sola vez (30)', async () => {
    const id = await club.playing('liga');
    const f = await club.firstOpen(id);
    const { match, four, teams } = await club.dated(id, f);
    club.at('2027-01-06', '21:00');
    await expect(matches.proposeResult(club.deps, four[0], match.id, { a: [four[0], four[2]], b: [four[1], four[3]] }, WIN))
      .rejects.toThrow('Las parejas de un cruce no se pueden cambiar.');
    // Ni cambiar de lado: los sets se leen desde «home».
    await expect(matches.proposeResult(club.deps, four[0], match.id, { a: teams.b, b: teams.a }, WIN))
      .rejects.toThrow('Las parejas de un cruce no se pueden cambiar.');
    await matches.proposeResult(club.deps, four[0], match.id, teams, WIN);
    expect((await club.fixture(id, f.id)).reported).toBe(true);
    await expect(dates.reportNotPlayed(club.deps, four[2], match.id)).rejects.toThrow('Ya hay un resultado apuntado.');
    await matches.answerResult(club.deps, four[2], match.id, 'confirmar');
    const closed = await club.state(id);
    await matches.settleDue(club.deps);
    expect(await club.state(id)).toEqual(closed);
    expect(await club.fixture(id, f.id)).toMatchObject({ status: 'jugado', matchId: match.id, result: { winner: f.home, sets: WIN } });
    expect(await club.store.levelsOf(four[0], 9)).toHaveLength(1);
  });

  it('el empate vale en liga y se rechaza en torneo (29)', async () => {
    for (const [format, ok] of [['liga', true], ['torneo', false]] as const) {
      club = new Club();
      const id = await club.playing(format);
      const f = await club.firstOpen(id);
      const { match, four, teams } = await club.dated(id, f);
      club.at('2027-01-06', '21:00');
      const sent = matches.proposeResult(club.deps, four[0], match.id, teams, TIE);
      if (!ok) await expect(sent).rejects.toThrow('En el torneo tiene que haber ganador.');
      else {
        await sent;
        await matches.answerResult(club.deps, four[3], match.id, 'confirmar');
        expect(await club.fixture(id, f.id)).toMatchObject({ status: 'jugado', result: { winner: null } });
      }
    }
  });

  it('«No se ha jugado» lo pasa a un administrador que no juegue, y ganar así no mueve el nivel (30)', async () => {
    const id = await club.playing('torneo');
    const f = await club.firstOpen(id);
    const { match, four } = await club.dated(id, f);
    club.at('2027-01-06', '19:40');
    await expect(dates.reportNotPlayed(club.deps, four[2], match.id)).rejects.toThrow('15 minutos');
    club.at('2027-01-06', '20:00');
    await dates.reportNotPlayed(club.deps, four[2], match.id);
    expect(await club.status(match.id)).toBe('cancelado');
    expect(await club.kinds(four[0])).toContain('no_jugado');
    expect(await club.kinds('admin')).toContain('por_decidir');
    await expect(admin.decide(club.deps, four[0], id, f.id, { type: 'gana', pairId: f.home ?? '' })).rejects.toThrow('Juegas este cruce.');
    await admin.decide(club.deps, 'admin', id, f.id, { type: 'gana', pairId: f.home ?? '' });
    expect(await club.fixture(id, f.id)).toMatchObject({ status: 'decidido', result: { winner: f.home, unplayed: true } });
    expect(await club.store.levelsOf(four[0], 9)).toEqual([]);
  });
});

describe('«No se ha jugado» y el resultado, a la vez', () => {
  it.each([0, 1])('solo vale una de las dos cosas, y partido y cruce coinciden (%i)', async (first) => {
    const id = await club.playing('liga');
    const f = await club.firstOpen(id);
    const { match, four, teams } = await club.dated(id, f);
    club.at('2027-01-06', '21:00');
    const orders = [
      () => dates.reportNotPlayed(club.deps, four[2], match.id),
      () => matches.proposeResult(club.deps, four[0], match.id, teams, WIN),
    ];
    const done = await Promise.allSettled([orders[first](), orders[1 - first]()]);
    expect(done.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    await matches.settleDue(club.deps);
    const { status, reported } = await club.fixture(id, f.id);
    expect([await club.status(match.id), status, reported])
      .toEqual(status === 'por_decidir' ? ['cancelado', 'por_decidir', false] : ['propuesto', 'con_fecha', true]);
  });

  it('si la competición no se guarda, se repara y sigue decidiendo un administrador', async () => {
    const id = await club.playing('liga');
    const f = await club.firstOpen(id);
    const { match, four } = await club.dated(id, f);
    club.at('2027-01-06', '21:00');
    await matches.settleDue(club.deps);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const save = vi.spyOn(club.store.competitions, 'save').mockRejectedValue(new Error('sin conexión'));
    await dates.reportNotPlayed(club.deps, four[2], match.id);
    save.mockRestore();
    log.mockRestore();
    await matches.settleDue(club.deps);
    expect((await club.fixture(id, f.id)).status).toBe('por_decidir');
  });
});

describe('si algo falla entre los dos guardados', () => {
  const quiet = () => vi.spyOn(console, 'error').mockImplementation(() => {});

  it('la siguiente puesta al día cuenta el resultado, sin repetir el nivel', async () => {
    const id = await club.playing('liga');
    const f = await club.firstOpen(id);
    const { match, four, teams } = await club.dated(id, f);
    club.at('2027-01-06', '21:00');
    await matches.proposeResult(club.deps, four[0], match.id, teams, WIN);
    const log = quiet();
    const save = vi.spyOn(club.store.competitions, 'save').mockRejectedValue(new Error('sin conexión'));
    await matches.answerResult(club.deps, four[2], match.id, 'confirmar');
    expect((await club.fixture(id, f.id)).status).toBe('con_fecha');
    save.mockRestore();
    await matches.settleDue(club.deps);
    const once = await club.state(id);
    expect(once.fixtures.find((x) => x.id === f.id)?.status).toBe('jugado');
    expect(await matches.settleDue(club.deps)).toBe(0);
    expect(await club.state(id)).toEqual(once);
    expect(await club.store.levelsOf(four[0], 9)).toHaveLength(1);
    log.mockRestore();
  });

  it('descarta la fecha si el partido se canceló y no llegó a contarse', async () => {
    const id = await club.playing('liga');
    const f = await club.firstOpen(id);
    const { match, four } = await club.dated(id, f);
    const log = quiet();
    const save = vi.spyOn(club.store.competitions, 'save').mockRejectedValueOnce(new Error('sin conexión'));
    await dates.refuseDate(club.deps, four[1], match.id);
    expect((await club.fixture(id, f.id)).status).toBe('con_fecha');
    await matches.settleDue(club.deps);
    expect((await club.fixture(id, f.id)).status).toBe('sin_fecha');
    save.mockRestore();
    log.mockRestore();
  });

  it('cancela el partido que ningún cruce espera, pero no uno recién creado', async () => {
    const id = await club.playing('liga');
    const f = await club.firstOpen(id);
    const { match } = await club.dated(id, f);
    const log = quiet();
    const real = club.store.commit.bind(club.store);
    const commit = vi.spyOn(club.store, 'commit').mockRejectedValue(new Error('sin conexión'));
    await admin.cancelAll(club.deps, 'admin', id, 'Obras en las pistas.');
    commit.mockImplementation(real);
    expect(await club.status(match.id)).toBe('programado');
    await matches.settleDue(club.deps);
    expect(await club.status(match.id)).toBe('programado');
    club.now += 3 * 60_000;
    await matches.settleDue(club.deps);
    expect(await club.status(match.id)).toBe('cancelado');
    log.mockRestore();
  });
});
