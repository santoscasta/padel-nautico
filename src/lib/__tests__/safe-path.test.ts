import { describe, expect, it } from 'vitest';
import { safePath } from '../safe-path';

describe('safePath', () => {
  it('acepta rutas internas con parámetros', () => {
    expect(safePath('/p/abc?x=1')).toBe('/p/abc?x=1');
  });
  it.each([null, '', 'https://otra.example', '//otra.example', '/\\otra.example', 'javascript:alert(1)', '/\t/otra.example',
    '/.//otra.example', '/..//otra.example', '/%2e//otra.example', '/a/..//otra.example/x'])(
    'rechaza %s', (value) => expect(safePath(value)).toBe('/app'));
});
