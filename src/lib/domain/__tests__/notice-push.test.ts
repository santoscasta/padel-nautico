import { describe, expect, it } from 'vitest';
import { advance } from '../advance';
import { cancel, join, leave } from '../commands';
import { pushAt, pushFor } from '../notice-push';
import { startOf } from '../time';
import { at, ctx, FOUR, match } from './helpers';

const plain = { text: 'x', starts: null };

describe('horas de silencio', () => {
  it('de día sale al momento y de noche espera a las 08:00', () => {
    expect(pushAt(plain, at('2026-12-24', '21:59'))).toBe(at('2026-12-24', '21:59'));
    expect(pushAt(plain, at('2026-12-24', '22:00'))).toBe(at('2026-12-25', '08:00'));
    expect(pushAt(plain, at('2026-12-25', '07:59'))).toBe(at('2026-12-25', '08:00'));
    expect(pushAt(plain, at('2026-12-25', '08:00'))).toBe(at('2026-12-25', '08:00'));
  });
  it('lo urgente suena de noche solo si el partido empieza en menos de 12 horas', () => {
    const night = at('2026-12-25', '23:00');
    const early = match([...FOUR], { time: '09:00' });
    const late = match([...FOUR], { time: '19:30' });
    expect(pushAt({ text: 'x', starts: startOf(early) }, night)).toBe(night);
    expect(pushAt({ text: 'x', starts: startOf(late) }, night)).toBe(at('2026-12-26', '08:00'));
  });
});

describe('texto del móvil', () => {
  const now = at('2026-12-23', '12:00');
  it('no lleva nombres ni motivos', () => {
    const texts = [
      ...leave(match([...FOUR]), 'b', ctx(now)).notices,
      ...cancel(match([...FOUR]), 'admin', 'Llueve mucho.', true, ctx(now)).notices,
    ].map((n) => n.push?.text ?? '');
    expect(texts).toContain('Queda una plaza libre en tu partido del sábado 26, 19:30.');
    expect(texts.join()).not.toMatch(/B\.|Llueve/);
  });
  it('unirse sin completar se queda en la campana', () => {
    expect(join(match(['a']), 'b', 2, ctx(now)).notices[0].push).toBeNull();
    expect(pushFor('resultado', match(), 'a')).toBeNull();
  });
  it('la víspera a las 08:00 recuerda la reserva pendiente al encargado', () => {
    const morning = at('2026-12-25', '08:01');
    const m = match([...FOUR], { tickedAt: at('2026-12-25', '00:00') });
    expect(advance(m, ctx(morning))?.notices).toMatchObject([{ to: 'a', kind: 'reserva_abierta', mail: false }]);
  });
});
