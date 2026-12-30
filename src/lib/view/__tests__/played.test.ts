import { expect, it } from 'vitest';
import { outcomeText } from '../played';

const won = [{ a: 6, b: 3 }, { a: 6, b: 4 }];

it('dice si ganaste o perdiste desde tu lado', () => {
  expect(outcomeText(won, 'a')).toBe('Ganaste');
  expect(outcomeText(won, 'b')).toBe('Perdiste');
});

it('sin ganador es empate', () => {
  expect(outcomeText([{ a: 6, b: 3 }, { a: 3, b: 6 }], 'a')).toBe('Empate');
});
