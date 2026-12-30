import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { FixtureView, SideView } from '@/lib/competitions/view';
import { MyFixture } from '../MyFixture';

const side = (name: string, mine: boolean): SideView =>
  ({ pair: { id: name, names: [`${name} P.`, `${name} L.`], mine, retired: false }, text: '', won: false });
const base: FixtureView = {
  id: 'f4', round: 4, roundName: 'Ronda 4', group: null, sides: [side('Eva', false), side('Marta', true)], state: 'Sin fecha', done: false,
  bye: false, future: false, due: 'domingo 10 de enero', mine: true, canPropose: true, date: null, champions: null,
};
const html = (patch: Partial<FixtureView> = {}) => renderToStaticMarkup(
  <MyFixture competitionId="c" fixture={{ ...base, ...patch }} round={{ href: '/app/competiciones/c?ronda=4#cruces', text: 'Ver la ronda 4' }} />,
);
const text = (s: string): string => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

it('sin fecha: las dos parejas, el límite, proponer fecha y su ronda', () => {
  expect(text(html())).toMatch(/Tu próximo cruce · Ronda 4 Sin fecha Tu pareja Marta P\. y Marta L\. Rivales Eva P\. y Eva L\. Tenéis hasta el domingo 10 de enero para jugarlo\. Proponer fecha Ver la ronda 4/);
  expect(html()).toContain('href="/app/competiciones/c?ronda=4#cruces"');
});

it('con una fecha por contestar, lo dice con palabras y lleva a contestarla', () => {
  const shown = html({ canPropose: false, date: { matchId: 'm', when: 'miércoles 6, 19:30', answer: 'tuya', text: 'Pendiente de tu respuesta', missing: 'También falta por contestar Eva L.' } });
  expect(text(shown)).toMatch(/Pendiente de tu respuesta .*Fecha propuesta Miércoles 6, 19:30 También falta por contestar Eva L\. .*Responder a la fecha/);
  expect(shown).toContain('href="/app/partidos/m?de=c"');
});

it('confirmada: ya no mete prisa con el límite', () => {
  const shown = text(html({ canPropose: false, date: { matchId: 'm', when: 'miércoles 6, 19:30', answer: 'completa', text: 'Fecha confirmada', missing: null } }));
  expect(shown).toMatch(/Fecha confirmada .*Ver el partido/);
  expect(shown).not.toContain('Tenéis hasta');
});

it('si ya no se puede jugar, no lo llama «próximo»', () => {
  expect(text(html({ due: null, canPropose: false, state: 'Decide un administrador' }))).toMatch(/Tu cruce · Ronda 4 Decide un administrador/);
});
