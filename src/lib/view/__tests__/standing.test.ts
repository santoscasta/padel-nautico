import { describe, expect, it } from 'vitest';
import { at, FOUR, match } from '@/lib/domain/__tests__/helpers';
import type { Match } from '@/lib/domain/match';
import { expireOffers } from '@/lib/domain/waitlist';
import { standingOf } from '../standing';
import { nextStepFor } from '../next-step';

const now = at('2026-12-25', '10:00');
const who = (id: string) => ({ id, elo: 1300, level: 35, gender: 'nd' as const });
const waiting = (id: string, until: number | null) => ({ memberId: id, since: now, until });
const invite = (memberId: string, muted = false) => ({ memberId, by: 'b', at: now, answer: null, muted });
const see = (m: Match, id = 'z', busy = false, at = now) => standingOf(m, who(id), at, busy);
const three = (patch: Partial<Match>) => match(['b', 'c', 'd'], { day: '2026-12-29', ...patch });

describe('cómo está en el partido quien lo mira', () => {
  const held = three({ waiting: [waiting('z', at('2026-12-25', '14:08')), waiting('y', null)] });
  it('una plaza ofrecida manda sobre la espera, y solo la ve quien la tiene', () => {
    expect([see(held), see(held, 'y'), see(held, 'x')]).toEqual(['plaza', 'espera', null]);
  });
  it('si vence, quien la tenía ya no la tiene y pasa a la siguiente persona', () => {
    const late = expireOffers(held, at('2026-12-25', '14:09')).match;
    expect([see(late, 'z', false, at('2026-12-25', '14:09')), see(late, 'y', false, at('2026-12-25', '14:09'))]).toEqual([null, 'plaza']);
  });
  it('aceptada, juega', () => {
    expect(see(match([...FOUR]), 'a')).toBe('juegas');
  });
  it('una plaza para cualquiera no se queda en «espera»', () => {
    expect(see(three({ waiting: [waiting('z', null)] }))).toBe('libre');
  });
  it('la invitación es solo de quien la recibe y, si la ha silenciado, no existe', () => {
    const m = three({ visibility: 'privado', invites: [invite('z'), invite('y', true)] });
    expect([see(m), see(m, 'y'), see(m, 'x')]).toEqual(['invitacion', null, null]);
    expect(see(m, 'z', true)).toBeNull();
  });
});

describe('el turno perdido se explica', () => {
  it('aunque la plaza siga libre', () => {
    const m = three({ missed: [{ memberId: 'z', until: at('2026-12-25', '14:08') }] });
    expect(nextStepFor(m, 'z', at('2026-12-25', '15:00'), { join: null })).toEqual({
      do: 'unirse', text: 'Tu turno terminó a las 14:08, pero queda una plaza. Entra quien llegue antes.',
    });
  });
  it('y también si el partido ya se ha llenado', () => {
    const m = match([...FOUR], { missed: [{ memberId: 'z', until: at('2026-12-25', '14:08') }] });
    const full = { join: 'El partido está completo.', wait: null };
    expect(nextStepFor(m, 'z', at('2026-12-25', '15:00'), full)).toEqual({
      do: 'esperar', text: 'Tu turno terminó a las 14:08 y el partido ya está completo. Puedes volver a la lista de espera.',
    });
    expect(nextStepFor(m, 'z', at('2026-12-26', '15:00'), full)).toMatchObject({ text: expect.stringMatching(/^Tu turno terminó el viernes 25 a las 14:08 y/) });
  });
});
