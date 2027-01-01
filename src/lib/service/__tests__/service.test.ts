import { beforeEach, describe, expect, it, vi } from 'vitest';
import { eloOf, levelOf } from '@/lib/domain/level';
import type { Seat } from '@/lib/domain/match';
import { instant } from '@/lib/domain/time';
import { MemoryStore } from '@/lib/store/memory-store';
import type { Member } from '@/lib/store/types';
import { NotFoundError, type Deps } from '../deps';
import { deliverMail, mailContent, subjectOf } from '../mail';
import * as matches from '../matches';
import * as members from '../members';

let now: number;
let store: MemoryStore;
let deps: Deps;
const THU = '2026-12-24';
const SAT = '2026-12-26';
const at = (day: string, clock: string) => { now = instant(day, clock); };

const member = (id: string, patch: Partial<Member> = {}): Member => ({
  id, status: 'aprobado', role: 'socio', firstName: id.toUpperCase(), lastName: 'Ejemplo', memberNumber: id, gender: 'nd',
  email: `${id}@example.com`, elo: 1200, rated: 10, played: 10, won: 5, mail: true, photo: null, reason: null,
  requestedAt: now, decidedAt: now, ...patch,
});
const input = (patch: Partial<matches.NewMatch> = {}): matches.NewMatch => ({
  day: SAT, time: '19:30', visibility: 'abierto', range: 'parecido', kind: 'todos', court: null, ...patch,
});
async function four(patch: Partial<matches.NewMatch> = {}) {
  const m = await matches.createMatch(deps, 'a', input(patch));
  for (const [i, id] of ['b', 'c', 'd'].entries()) await matches.joinMatch(deps, id, m.id, (i + 2) as Seat, m.code);
  return m;
}
const TEAMS = { a: ['a', 'b'], b: ['c', 'd'] } as const;
const WIN = [{ a: 6, b: 4 }, { a: 6, b: 3 }];
const texts = async (id: string) => (await store.listNotices(id, 50)).map((n) => n.text);
const status = async (id: string) => (await store.getMatch(id))?.status;

beforeEach(async () => {
  at(THU, '10:00');
  store = new MemoryStore(() => now);
  deps = { store, now: () => now, adminEmails: ['admin@example.com'] };
  for (const id of ['a', 'b', 'c', 'd', 'e', 'admin']) await store.insertMember(member(id));
});

describe('crear y unirse', () => {
  it('fija el rango con el nivel del organizador y rechaza a quien no llega', async () => {
    await store.insertMember(member('f', { elo: eloOf(34) }));
    await store.insertMember(member('g', { elo: eloOf(28) }));
    const m = await matches.createMatch(deps, 'f', input());
    expect(m.range).toEqual({ min: 29, max: 39 });
    await expect(matches.joinMatch(deps, 'g', m.id, 3, null)).rejects.toThrow('Es para niveles de 2,9 a 3,9 y el tuyo es 2,8.');
  });

  it('no deja pasar de cuatro aunque lleguen a la vez', async () => {
    const m = await matches.createMatch(deps, 'a', input());
    await matches.joinMatch(deps, 'b', m.id, 2, null);
    await matches.joinMatch(deps, 'c', m.id, 3, null);
    const race = await Promise.allSettled(['d', 'e'].map((id) => matches.joinMatch(deps, id, m.id, 4, null)));
    expect(race.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect((await store.getMatch(m.id))?.players).toHaveLength(4);
  });

  it('impide dos partidos el mismo día, al crear y al unirse', async () => {
    await matches.createMatch(deps, 'a', input());
    await expect(matches.createMatch(deps, 'a', input({ time: '12:00' }))).rejects.toThrow('Ya tienes un partido ese día');
    const other = await matches.createMatch(deps, 'b', input({ time: '12:00' }));
    await expect(matches.joinMatch(deps, 'a', other.id, 2, null)).rejects.toThrow('Ya tienes un partido ese día');
  });

  it('esconde los privados a quien no trae el enlace', async () => {
    const m = await matches.createMatch(deps, 'a', input({ visibility: 'privado' }));
    expect(await store.listScheduled(THU, SAT, 'b')).toEqual([]);
    await expect(matches.joinMatch(deps, 'b', m.id, 2, null)).rejects.toBeInstanceOf(NotFoundError);
    await expect(matches.joinMatch(deps, 'admin', m.id, 2, null)).rejects.toBeInstanceOf(NotFoundError);
    await expect(matches.leaveMatch(deps, 'b', m.id)).rejects.toBeInstanceOf(NotFoundError);
    await matches.joinMatch(deps, 'b', m.id, 2, m.code);
    expect((await store.getMatch(m.id))?.players).toHaveLength(2);
  });

  it('valida día, hora, tipo y pista en el servidor', async () => {
    const make = (patch: Partial<matches.NewMatch>) => matches.createMatch(deps, 'a', input(patch));
    await expect(make({ day: '2027-01-01' })).rejects.toThrow('Elige un día');
    await expect(make({ day: 'ayer' })).rejects.toThrow('Elige un día');
    await expect(make({ time: '19:45' })).rejects.toThrow('Elige una hora');
    await expect(make({ day: THU, time: '10:30' })).rejects.toThrow('empieza en menos de una hora');
    await expect(make({ kind: 'femenino' })).rejects.toThrow('No puedes crear');
    await expect(make({ court: 1 })).rejects.toThrow('La reserva se abre el viernes 25 a las 00:00.');
  });

  it('no deja jugar a quien no está aprobado o no tiene nivel', async () => {
    await store.insertMember(member('p', { status: 'pendiente' }));
    await store.insertMember(member('n', { elo: null }));
    await expect(matches.createMatch(deps, 'p', input())).rejects.toBeInstanceOf(NotFoundError);
    await expect(matches.createMatch(deps, 'n', input())).rejects.toThrow('contesta cinco preguntas');
  });
});

describe('pista', () => {
  it('se apunta desde las 00:00 del día anterior y no se repite', async () => {
    const m = await four();
    at(THU, '23:59');
    await expect(matches.setCourt(deps, 'a', m.id, 2, 'a')).rejects.toThrow('La reserva se abre');
    at('2026-12-25', '00:00');
    await matches.setCourt(deps, 'b', m.id, 2, 'b');
    await store.insertMember(member('z'));
    await expect(matches.createMatch(deps, 'z', input({ court: 2 }))).rejects.toThrow('La pista 2 ya está apuntada en otro partido a las 19:30.');
  });

  it('desactiva la hora con las cuatro pistas ocupadas, también al cambiarla', async () => {
    at('2026-12-25', '10:00');
    for (const [i, id] of ['b', 'c', 'd', 'e'].entries()) await matches.createMatch(deps, id, input({ court: i + 1 }));
    await expect(matches.createMatch(deps, 'a', input())).rejects.toThrow('Las 4 pistas');
    const m = await matches.createMatch(deps, 'a', input({ time: '12:00' }));
    await expect(matches.changeTime(deps, 'a', m.id, '19:30')).rejects.toThrow('Las 4 pistas');
    await matches.noCourt(deps, 'a', m.id);
    await matches.changeTime(deps, 'a', m.id, '18:00');
    expect(await store.getMatch(m.id)).toMatchObject({ time: '18:00', court: { state: 'sin_reservar' } });
  });
});

describe('resultado', () => {
  const played = async () => {
    const m = await four();
    at(SAT, '21:00');
    await matches.settleDue(deps);
    await matches.proposeResult(deps, 'a', m.id, TEAMS, WIN);
    return m;
  };

  it('mueve el nivel una sola vez aunque confirmen dos a la vez', async () => {
    const m = await played();
    const both = await Promise.allSettled(['c', 'd'].map((id) => matches.answerResult(deps, id, m.id, 'confirmar')));
    expect(both.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect((await store.getMembers(['a', 'b', 'c', 'd'])).map((x) => x.elo)).toEqual([1216, 1216, 1184, 1184]);
    expect(await store.getMember('a')).toMatchObject({ rated: 11, played: 11, won: 6 });
  });

  it('se da por confirmado a las 48 horas sin tarea programada, y confirmar tarde no lo repite', async () => {
    const m = await played();
    at('2026-12-28', '21:00');
    await expect(matches.answerResult(deps, 'c', m.id, 'confirmar')).rejects.toThrow('ya tiene respuesta');
    expect(await status(m.id)).toBe('cerrado');
    expect((await store.getMember('a'))?.elo).toBe(1216);
  });

  it('lleva una contrapropuesta sin respuesta a revisión, y no decide quien jugó', async () => {
    const m = await played();
    await matches.counterResult(deps, 'c', m.id, TEAMS, [{ a: 4, b: 6 }, { a: 3, b: 6 }]);
    at('2026-12-28', '21:00');
    await matches.settleDue(deps);
    expect(await status(m.id)).toBe('en_revision');
    expect(await texts('admin')).toContain('No hay acuerdo en el resultado del sábado 26, 19:30. Decidirá un administrador.');
    await expect(matches.adminDecide(deps, 'a', m.id, 'primera')).rejects.toThrow('otro administrador');
    await matches.adminDecide(deps, 'admin', m.id, 'segunda');
    expect((await store.getMember('c'))?.elo).toBe(1216);
  });
});

describe('alta y cuenta', () => {
  const who = (id: string, email: string) => ({ id, email, googleEmail: email, name: null });
  const form = { firstName: ' Nora ', lastName: 'De  Prueba', memberNumber: ' ab-1 ', gender: 'mujer', adult: true, privacy: true };

  it('aprueba sola a quien administra y deja pendiente al resto', async () => {
    deps = { ...deps, adminEmails: ['admin@example.com', 'jefa@example.com'] };
    await members.requestAccess(deps, who('j', 'jefa@example.com'), form);
    await members.requestAccess(deps, who('n', 'nora@example.com'), form);
    expect(await store.getMember('j')).toMatchObject({ status: 'aprobado', role: 'socio', firstName: 'Nora', lastName: 'De Prueba', memberNumber: 'AB-1' });
    expect((await store.getMember('n'))?.status).toBe('pendiente');
    expect(await texts('admin')).toContain('Hay una solicitud de alta por revisar.');
  });

  describe('correos de altas por revisar', () => {
    const ask = (id: string) => members.requestAccess(deps, who(id, `${id}@example.com`), form);
    const mails = async () => (await store.claimMail(50)).filter((m) => m.kind === 'alta').map((m) => m.email);

    it('manda un solo correo aunque lleguen varias, y las avisa todas en la app', async () => {
      for (const id of ['n1', 'n2', 'n3']) { await ask(id); now += 60_000; }
      expect(await mails()).toEqual(['admin@example.com']);
      expect((await texts('admin')).filter((t) => t === 'Hay una solicitud de alta por revisar.')).toHaveLength(3);
    });

    it('no manda otro mientras quede una sin revisar', async () => {
      await ask('n1');
      now += 60_000;
      await ask('n2');
      await mails();
      await members.approve(deps, 'n1', 'AB-1|n2:pendiente');
      now += 60_000;
      await ask('n3');
      expect(await mails()).toEqual([]);
    });

    it('vuelve a mandarlo cuando ya estaban todas revisadas', async () => {
      await ask('n1');
      await mails();
      await members.reject(deps, 'n1', 'El número no coincide');
      now += 60_000;
      await ask('n2');
      expect(await mails()).toEqual(['admin@example.com']);
    });

    it('si dos llegan en el mismo instante, sale exactamente un correo', async () => {
      await Promise.all([ask('n2'), ask('n1')]);
      expect(await mails()).toEqual(['admin@example.com']);
    });

    it('el correo explica que no habrá otro hasta revisarlas', () => {
      const mail = { id: '1', email: 'x@example.com', firstName: 'X', kind: 'alta', href: '/app/admin', body: 'Hay una solicitud de alta por revisar.' };
      const { subject, text, html } = mailContent(mail, 'https://example.com');
      const note = 'No te mandaremos más correos de altas hasta que las hayas revisado todas.';
      expect(subject).toBe('Hay una solicitud de alta por revisar');
      expect(text).toContain(note);
      expect(html).toContain(note);
      expect(mailContent({ ...mail, kind: 'hora' }, 'https://example.com').text).not.toContain(note);
    });
  });

  it('guarda cuándo se aceptó la privacidad, lo renueva al reenviar la solicitud y lo borra con la cuenta', async () => {
    await members.requestAccess(deps, who('n', 'n@example.com'), form);
    const first = now;
    expect((await store.getMember('n'))?.privacyAt).toBe(first);
    await members.reject(deps, 'n', 'El número no coincide');
    now += 60_000;
    await members.requestAccess(deps, who('n', 'n@example.com'), form);
    expect((await store.getMember('n'))?.privacyAt).toBe(first + 60_000);
    await store.forget('n');
    expect((await store.getMember('n'))?.privacyAt).toBeUndefined();
  });

  it('exige los campos y las casillas', async () => {
    const send = members.requestAccess(deps, who('n', 'n@example.com'), { ...form, memberNumber: 'x_1', adult: false });
    await expect(send).rejects.toMatchObject({ fields: { adult: 'Pádel Náutico es solo para mayores de 18 años.', memberNumber: expect.any(String) } });
  });

  it('el número de socio es opcional: en blanco se guarda sin número, pero mal escrito se avisa', async () => {
    await members.requestAccess(deps, who('n', 'n@example.com'), { ...form, memberNumber: '  ' });
    expect(await store.getMember('n')).toMatchObject({ status: 'pendiente', memberNumber: null });
    await members.correctMember(deps, 'n', { firstName: 'Nora', lastName: 'Prueba', memberNumber: 'ab-2' });
    expect((await store.getMember('n'))?.memberNumber).toBe('AB-2');
    await members.correctMember(deps, 'n', { firstName: 'Nora', lastName: 'Prueba', memberNumber: '' });
    expect((await store.getMember('n'))?.memberNumber).toBeNull();
    expect((await store.searchMembers('null')).map((m) => m.id)).toEqual([]);
    await expect(members.correctMember(deps, 'n', { firstName: 'Nora', lastName: 'Prueba', memberNumber: 'x_1' }))
      .rejects.toMatchObject({ fields: { memberNumber: 'Usa solo letras, cifras y guiones, o déjalo en blanco.' } });
  });

  it('deja corregir y reenviar tras un rechazo con motivo', async () => {
    await members.requestAccess(deps, who('n', 'n@example.com'), form);
    await expect(members.reject(deps, 'n', 'no')).rejects.toThrow('entre 5 y 200');
    await members.reject(deps, 'n', 'El número no coincide');
    expect(await store.getMember('n')).toMatchObject({ status: 'rechazado', reason: 'El número no coincide.' });
    await members.requestAccess(deps, who('n', 'n@example.com'), form);
    expect(await store.getMember('n')).toMatchObject({ status: 'pendiente', reason: null });
    await expect(members.requestAccess(deps, who('n', 'n@example.com'), form)).rejects.toThrow('ya está enviada');
  });

  it('calcula el nivel inicial y no deja repetirlo con partidos', async () => {
    await store.insertMember(member('n', { elo: null, rated: 0, played: 0 }));
    await members.saveLevel(deps, 'n', [2, 2, 2, 2, 1]);
    expect(levelOf((await store.getMember('n'))?.elo ?? 0)).toBe(37);
    await expect(members.saveLevel(deps, 'a', [0, 0, 0, 0, 0])).rejects.toThrow('No se puede repetir');
    await expect(members.saveLevel(deps, 'n', [9, 0, 0, 0, 0])).rejects.toThrow('Elige una respuesta');
  });

  it('al suspender, le da de baja de sus partidos', async () => {
    const m = await four();
    await members.suspend(deps, 'a', 'Incumple las normas');
    expect(await store.getMatch(m.id)).toMatchObject({ organizerId: 'b', players: expect.not.arrayContaining([expect.objectContaining({ memberId: 'a' })]) });
    await expect(members.suspend(deps, 'admin', 'Prueba de bloqueo')).rejects.toThrow('cargo');
    await expect(members.suspend(deps, 'a', 'Incumple las normas')).resolves.toBeUndefined();
    await members.readmit(deps, 'a');
    expect((await store.getMember('a'))?.status).toBe('aprobado');
  });

  it('al borrar la cuenta, borra los datos y deja sin resultado lo pendiente', async () => {
    const m = await four();
    at(SAT, '21:00');
    await expect(members.deleteAccount(deps, 'a', 'si')).rejects.toThrow('BORRAR');
    await members.deleteAccount(deps, 'a', 'borrar');
    expect(await status(m.id)).toBe('sin_resultado');
    expect(await store.getMember('a')).toMatchObject({ status: 'borrado', firstName: null, email: null, elo: null });
  });

  it('valida las horas', async () => {
    await expect(members.saveHours(deps, [])).rejects.toThrow('al menos una');
    await expect(members.saveHours(deps, ['08:00'])).rejects.toThrow('entre las 09:00');
    await expect(members.saveHours(deps, ['10:00', '11:00'])).rejects.toThrow('90 minutos');
    await members.saveHours(deps, ['20:00', '09:00']);
    expect(await store.getHours()).toEqual(['09:00', '20:00']);
  });
});

describe('correo', () => {
  it('saca el asunto de la primera frase sin partir los nombres', () => {
    expect(subjectOf('Marta R. se ha dado de baja del sábado 26, 19:30. Queda una plaza libre.')).toBe('Marta R. se ha dado de baja del sábado 26, 19:30');
    expect(subjectOf('Ya puedes jugar. Busca un partido.')).toBe('Ya puedes jugar');
  });

  it('si el proveedor está saturado, lo deja en la cola y lo reintenta a los diez minutos', async () => {
    await four();
    const config = (status: number) => ({
      key: 'k', from: 'Pádel Náutico <pala@example.com>', origin: 'https://pala.example.com', pause: async () => undefined,
      send: vi.fn(async () => new Response('{}', { status })),
    });
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(await deliverMail(deps, config(429))).toBe(0);
    now += 10 * 60_000;
    expect(await deliverMail(deps, config(200))).toBe(3);
    log.mockRestore();
  });

  it('envía cada aviso una vez y respeta a quien lo apagó', async () => {
    await store.updateMember('c', ['aprobado'], { mail: false });
    await four();
    const send = vi.fn(async () => new Response('{}', { status: 200 }));
    const config = { key: 'k', from: 'Pádel Náutico <pala@example.com>', origin: 'https://pala.example.com', send, pause: async () => undefined };
    expect(await deliverMail(deps, config)).toBe(2);
    expect(await deliverMail(deps, config)).toBe(0);
    const bodies = send.mock.calls.map((c) => JSON.parse(String((c as unknown as [string, RequestInit])[1].body)));
    expect(bodies.map((b) => b.to[0]).sort()).toEqual(['a@example.com', 'b@example.com']);
    expect(bodies[0].subject).toBe('Ya sois cuatro para el sábado 26, 19:30');
  });
});
