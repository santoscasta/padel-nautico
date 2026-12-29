import { describe, expect, it } from 'vitest';
import { matchesWords, searchWords } from '../search';

describe('buscar socios', () => {
  it('encuentra aunque falten las tildes o cambie el orden', () => {
    expect(matchesWords('Raúl Bravo D-105', searchWords('bravo raul'))).toBe(true);
    expect(matchesWords('Íñigo Peña', searchWords('INIGO peña'))).toBe(true);
    expect(matchesWords('Raúl Bravo', searchWords('raul campos'))).toBe(false);
  });
  it('quita los signos que alterarían la consulta', () => {
    expect(searchWords('a%,b(c)_*')).toEqual(['a', 'b', 'c']);
  });
});
