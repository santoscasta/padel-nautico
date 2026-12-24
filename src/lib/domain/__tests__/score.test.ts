import { describe, expect, it } from 'vitest';
import { scoreError, scoreText, winnerOf } from '../score';

const s = (text: string) => text.split(' ').map((x) => { const [a, b] = x.split('-').map(Number); return { a, b }; });

describe('tanteo', () => {
  it.each(['6-4', '6-4 6-3', '6-4 3-6 7-6', '7-5 2-3', '6-4 3-6 4-2', '4-4', '6-5'])('admite %s', (t) => {
    expect(scoreError(s(t))).toBeNull();
  });

  it.each([
    ['5-4 6-3', 'Solo el último set puede quedar sin terminar.'],
    ['7-3', 'Revisa el set 1: 7–3 no es un final posible.'],
    ['6-4 6-3 1-0', 'Con dos sets ganados no hay tercero.'],
    ['0-0', 'Apunta al menos un juego.'],
    ['8-6', 'Los juegos de un set van de 0 a 7.'],
    ['1.5-0', 'Los juegos de un set van de 0 a 7.'],
  ])('rechaza %s', (t, error) => expect(scoreError(s(t))).toBe(error));

  it('rechaza cero o más de tres sets', () => {
    expect(scoreError([])).not.toBeNull();
    expect(scoreError(s('6-4 4-6 6-4 6-4'))).not.toBeNull();
  });

  it('decide quién gana', () => {
    expect(winnerOf(s('6-4 3-6 4-2'))).toBe('a');
    expect(winnerOf(s('6-4 4-6 3-3'))).toBeNull();
    expect(winnerOf(s('4-6 6-7'))).toBe('b');
    expect(winnerOf(s('6-4 1-5'))).toBe('a');
    expect(winnerOf(s('6-4 4-6'))).toBeNull();
    expect(winnerOf([])).toBeNull();
  });

  it('da la vuelta al tanteo para la otra pareja', () => {
    expect(scoreText(s('6-4 3-6'), true)).toBe('4-6, 6-3');
  });
});
