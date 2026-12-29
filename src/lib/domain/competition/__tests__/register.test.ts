import { describe, expect, it } from 'vitest';
import { createCompetition, extendRegistration } from '../create';
import { acceptPair, invitePartner, joinByLink, proposePair, rejectPair } from '../register';
import { cancelCompetition, removeMember, withdrawPair } from '../withdraw';
import { ADMIN, at, BEFORE, create, ctx, enroll, enrolled, input, kinds, member, published } from './helpers';

const statusOf = (s: ReturnType<typeof create>, id: string) => s.pairs.find((p) => p.id === id)?.status;

describe('crear', () => {
  it('pone los valores por defecto', () => {
    const c = createCompetition(input('torneo', { maxPairs: undefined, roundWeeks: undefined }), ADMIN, BEFORE).competition;
    expect([c.maxPairs, c.roundWeeks, c.status, c.range]).toEqual([8, 2, 'inscripcion', { min: 10, max: 70 }]);
  });

  it.each([
    [{ name: 'ab' }], [{ name: 'x'.repeat(41) }], [{ maxPairs: 3 }], [{ maxPairs: 25 }], [{ maxPairs: 4.5 }],
    [{ startsOn: '2027-01-12' }], [{ startsOn: '2027-01-04' }], [{ closesOn: '2027-01-01' }],
    [{ closesOn: 'ayer' }], [{ range: { min: 40, max: 30 } }], [{ roundWeeks: 3 as 1 }],
  ])('rechaza %j', (patch) => {
    expect(() => create('liga', patch)).toThrow();
  });

  it('el torneo no pasa de 16 parejas', () => {
    expect(() => create('torneo', { maxPairs: 17 })).toThrow();
  });
});

describe('inscripción por parejas', () => {
  const me = member('a1');
  const partner = member('b1');
  const proposed = () => proposePair(create('liga'), { pairId: 'p1', me, partner }, BEFORE);

  it('cuenta cuando la otra persona acepta, y avisa a cada una', () => {
    const first = proposed();
    expect(statusOf(first.state, 'p1')).toBe('propuesta');
    expect(first.notices).toMatchObject([{ kind: 'pareja_propuesta', to: ['b1'] }]);
    const second = acceptPair(first.state, 'p1', partner, me, BEFORE);
    expect(statusOf(second.state, 'p1')).toBe('inscrita');
    expect(second.notices).toMatchObject([{ kind: 'pareja_aceptada', to: ['a1'] }]);
  });

  it('solo contesta la persona propuesta', () => {
    expect(() => acceptPair(proposed().state, 'p1', member('z'), me, BEFORE)).toThrow();
    const out = rejectPair(proposed().state, 'p1', 'b1', BEFORE);
    expect(statusOf(out.state, 'p1')).toBe('retirada');
    expect(out.notices).toMatchObject([{ kind: 'pareja_rechazada', to: ['a1'] }]);
  });

  it('da los textos del diseño', () => {
    const one = enrolled('liga', 1);
    const late = ctx(at('2027-01-09', '00:01'));
    const pair = (a: string, b: string) => ({ pairId: 'x', me: member(a), partner: member(b) });
    expect(() => proposePair(one, pair('a2', 'b2'), late)).toThrow('La inscripción se cerró el viernes 8 de enero.');
    expect(() => proposePair(one, pair('a1', 'z'), BEFORE)).toThrow('Ya estás en otra pareja de esta competición.');
    expect(() => proposePair(one, pair('z', 'b1'), BEFORE)).toThrow('Esa persona ya está en otra pareja.');
    const ranged = create('liga', { range: { min: 30, max: 40 } });
    expect(() => proposePair(ranged, { pairId: 'x', me: member('a'), partner: member('b', 1600) }, BEFORE))
      .toThrow('Esa persona no puede jugar esta competición.');
    expect(() => proposePair(ranged, { pairId: 'x', me: member('a', 1600), partner: member('b') }, BEFORE))
      .toThrow('Vuestro nivel tiene que estar entre 3,0 y 4,0.');
    expect(() => proposePair(ranged, { pairId: 'x', me: { ...member('a'), elo: null }, partner }, BEFORE)).toThrow();
    expect(() => proposePair(create('liga', { kind: 'masculino' }), pair('a', 'b'), BEFORE)).toThrow();
    expect(() => proposePair(create('liga'), pair('a', 'a'), BEFORE)).toThrow();
  });

  it('el enlace vale para una sola persona', () => {
    const invited = invitePartner(create('liga'), { pairId: 'p1', me, code: 'abc' }, BEFORE).state;
    const joined = joinByLink(invited, 'abc', partner, me, BEFORE).state;
    expect(joined.pairs[0]).toMatchObject({ players: ['a1', 'b1'], status: 'inscrita', inviteCode: null });
    expect(() => joinByLink(joined, 'abc', member('z'), me, BEFORE)).toThrow();
    expect(() => joinByLink(invited, 'abc', me, me, BEFORE)).toThrow();
    expect(() => joinByLink(invited, 'abc', partner, me, ctx(at('2027-01-09')))).toThrow('La inscripción se cerró');
  });

  it('lleno, va a reserva y entra por orden de aceptación', () => {
    let s = enrolled('liga', 6, { maxPairs: 4 });
    expect(s.pairs.map((p) => p.status).slice(4)).toEqual(['reserva', 'reserva']);
    const out = withdrawPair(s, 'p2', 'b2', BEFORE);
    s = out.state;
    expect([statusOf(s, 'p2'), statusOf(s, 'p5'), statusOf(s, 'p6')]).toEqual(['retirada', 'inscrita', 'reserva']);
    expect(kinds(out)).toEqual(['pareja_retirada', 'pareja_inscrita']);
    expect(out.notices[0].to).toEqual(['a2']);
  });

  it('solo se retira la pareja o un administrador, y puede volver a inscribirse', () => {
    const s = enrolled('liga', 1);
    expect(() => withdrawPair(s, 'p1', 'z', BEFORE)).toThrow();
    const out = withdrawPair(s, 'p1', ADMIN, BEFORE);
    expect(out.notices[0].to).toEqual(['a1', 'b1']);
    expect(statusOf(enroll({ ...out.state, pairs: [] }, 1), 'p1')).toBe('inscrita');
    expect(() => withdrawPair(out.state, 'p1', 'a1', BEFORE)).toThrow();
  });

  it('suspender a alguien retira su pareja', () => {
    const out = removeMember(enrolled('liga', 2), 'b1', 'suspendido', BEFORE);
    expect(statusOf(out.state, 'p1')).toBe('retirada');
    expect(out.notices[0].to).toEqual(['a1']);
  });

  it('amplía la inscripción y mueve el comienzo si hace falta', () => {
    const s = extendRegistration(enrolled('liga', 1), '2027-01-15', ctx(at('2027-01-09'))).state;
    expect([s.competition.closesOn, s.competition.startsOn]).toEqual(['2027-01-15', '2027-01-18']);
    expect(() => extendRegistration(s, '2027-01-10', ctx(at('2027-01-09')))).toThrow();
  });

  it('cancelar exige motivo y cancela las fechas pendientes', () => {
    const s = published('liga', 4);
    expect(() => cancelCompetition(s, '  ', ADMIN, BEFORE)).toThrow();
    const withDate = { ...s, fixtures: s.fixtures.map((f, i) => (i ? f : { ...f, status: 'con_fecha' as const, matchId: 'm1' })) };
    const out = cancelCompetition(withDate, 'No hay pistas', ADMIN, BEFORE);
    expect(out.state.competition).toMatchObject({ status: 'cancelada', reason: 'No hay pistas' });
    expect(out.cancelMatches).toEqual(['m1']);
    expect(kinds(out)).toEqual(['competicion_cancelada']);
    expect(() => cancelCompetition(out.state, 'otra', ADMIN, BEFORE)).toThrow();
  });
});
