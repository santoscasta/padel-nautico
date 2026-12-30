import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { Proposal } from '@/lib/domain/match';
import { ScoreCard } from '../ScoreCard';

const proposal: Proposal = { by: 'a', at: 0, teams: { a: ['a', 'b'], b: ['c', 'd'] }, sets: [{ a: 6, b: 2 }, { a: 7, b: 5 }] };
const html = (mismatch?: { sets: number[]; text: string }) => renderToStaticMarkup(
  <ScoreCard title="Primera versión" proposal={proposal} people={new Map()} viewerId="" full mismatch={mismatch} />,
);

it('en la ficha del partido no habla de discrepancias', () => {
  expect(html()).not.toContain('No coincide');
});

it('señala solo el set distinto, también para quien no ve el color', () => {
  const marked = html({ sets: [1], text: 'No coincide: set 2' });
  expect(marked).toContain('No coincide: set 2');
  expect(marked.match(/Set 2, no coincide: /g)).toHaveLength(2);
  expect(marked).not.toContain('Set 1, no coincide');
  expect(marked.match(/bg-oro underline/g)).toHaveLength(2);
});
