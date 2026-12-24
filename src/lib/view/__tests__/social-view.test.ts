import { describe, expect, it } from 'vitest';
import { at, FOUR, match } from '@/lib/domain/__tests__/helpers';
import { nextStepFor, offerFor } from '../next-step';
import { joinNames, leavesText, levelHint, limitFrom } from '../text';

const NOW = at('2026-12-24', '12:00');
const invites = [{ memberId: 'x', by: 'a', at: NOW, answer: null, muted: false }];

describe('frases', () => {
  it('usa «e» delante de i', () => {
    expect(joinNames(['Ana P.', 'Luis V.', 'Inés C.'])).toBe('Ana P., Luis V. e Inés C.');
    expect(joinNames(['Ana P.'])).toBe('Ana P.');
  });
  it('dice el día solo si el límite es mañana', () => {
    expect(limitFrom(at('2026-12-24', '18:30'), NOW)).toBe('las 18:30');
    expect(limitFrom(at('2026-12-25', '09:30'), NOW)).toBe('mañana a las 09:30');
  });
  it('avisa de las listas que se dejan', () => {
    expect(leavesText([])).toBeNull();
    expect(leavesText(['19:30'])).toBe('Saldrás de la lista de espera del partido de las 19:30.');
    expect(leavesText(['19:30', '12:00'])).toBe('Saldrás de la lista de espera de los partidos de las 12:00 y las 19:30.');
  });
  it('marca el nivel provisional', () => {
    expect(levelHint({ elo: null, rated: 0 })).toBeUndefined();
    expect(levelHint({ elo: 1200, rated: 0 })).toContain('Nivel ≈');
    expect(levelHint({ elo: 1200, rated: 50 })).not.toContain('≈');
  });
});

describe('qué puede hacer quien no juega', () => {
  it('una invitación que no puede aceptar se puede contestar', () => {
    const m = match(['a'], { invites });
    expect(nextStepFor(m, 'x', NOW, { join: 'Ya tienes un partido ese día.', inviter: 'Ana P.' }))
      .toEqual({ do: 'invitado', text: 'Ana P. te invita a este partido.', block: 'Ya tienes un partido ese día.' });
    expect(offerFor(m, 'x')).toBe('invitacion');
  });
  it('su turno, su puesto en la lista o por qué no puede esperar', () => {
    const wait = (until: number | null) => [{ memberId: 'x', since: NOW, until }];
    expect(nextStepFor(match(['a', 'b', 'c'], { waiting: wait(at('2026-12-25', '09:30')) }), 'x', NOW, { join: null }))
      .toEqual({ do: 'turno', text: 'Hay una plaza para ti hasta mañana a las 09:30.' });
    expect(nextStepFor(match(FOUR, { waiting: wait(null) }), 'x', NOW, { join: 'lleno' })).toMatchObject({ do: 'en-espera', text: 'Eres el 1.º de la lista de espera.' });
    expect(nextStepFor(match(FOUR), 'x', NOW, { join: 'lleno', wait: null })).toMatchObject({ do: 'esperar' });
    expect(nextStepFor(match(FOUR), 'x', NOW, { join: 'lleno', wait: 'Es un partido femenino.' })).toEqual({ do: 'bloqueado', text: 'Es un partido femenino.' });
    expect(nextStepFor(match(FOUR), 'x', NOW, { join: 'lleno', wait: 'Este partido ya no admite jugadores.' })).toEqual({ do: 'bloqueado', text: 'El partido está completo.' });
  });
});
