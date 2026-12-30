import { expect, it } from 'vitest';
import { eloOf } from '@/lib/domain/level';
import { choose, splitInvited } from '../invited';
import type { Companion } from '../types';

const ana: Companion = { id: 'ana', name: 'Ana P.', elo: eloOf(30), kinds: ['todos', 'femenino', 'mixto'] };
const luis: Companion = { id: 'luis', name: 'Luis V.', elo: eloOf(30), kinds: ['todos', 'masculino', 'mixto'] };
const pro: Companion = { id: 'pro', name: 'Pía R.', elo: eloOf(60), kinds: ['todos', 'femenino', 'mixto'] };
const all = [ana, luis, pro];
const range = { min: 25, max: 35 };
const ids = (list: ReadonlyArray<Companion>) => list.map((c) => c.id);

it('quien deja de encajar no se pierde: se dice si es por el nivel o por el tipo', () => {
  const s = splitInvited(all, ['ana', 'luis', 'pro'], { open: true, range, kind: 'femenino' });
  expect([ids(s.fitting), ids(s.invited), ids(s.offLevel), ids(s.offKind)]).toEqual([['ana'], ['ana'], ['pro'], ['luis']]);
});

it('en un partido privado encajan todos', () => {
  const s = splitInvited(all, ['luis', 'pro'], { open: false, range, kind: 'femenino' });
  expect([ids(s.invited), s.offLevel, s.offKind]).toEqual([['luis', 'pro'], [], []]);
});

it('marcar a otra persona conserva a quien ahora no encaja', () => {
  expect(choose(['luis', 'pro'], [ana], ['ana'])).toEqual(['luis', 'pro', 'ana']);
  expect(choose(['ana', 'luis'], [ana], [])).toEqual(['luis']);
});
