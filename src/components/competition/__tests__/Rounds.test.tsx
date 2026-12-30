import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, expect, it, vi } from 'vitest';
import type { FixtureView, RoundView, SideView } from '@/lib/competitions/view';
import { Bracket } from '../Bracket';
import { RoundLink } from '../RoundLink';
import { Rounds, RoundsInUrl } from '../Rounds';

let query = '';
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(query) }));
beforeEach(() => { query = ''; });

const side = (name: string, won = false): SideView =>
  ({ pair: { id: name, names: [`${name} Uno`, `${name} Dos`], mine: false, retired: false }, text: '', won });
const fixture = (round: number, patch: Partial<FixtureView> = {}): FixtureView => ({
  id: `f${round}`, round, roundName: `Ronda ${round}`, group: null, sides: [side('A'), side('B')], state: 'Sin fecha', done: false,
  bye: false, future: false, due: null, mine: false, canPropose: false, date: null, champions: null, ...patch,
});
const rounds: ReadonlyArray<RoundView> = [1, 2, 3, 4].map((n) => ({ round: n, name: `Ronda ${n}`, fixtures: [fixture(n)] }));
const text = (html: string): string => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const inUrl = () => renderToStaticMarkup(<RoundsInUrl competitionId="c" rounds={rounds} initial={3} current={3} bracket={false} />);
const title = (html: string) => text(html.match(/<h3.*?<\/h3>/)?.[0] ?? '').trim();

it('abre la ronda de la dirección y, si no hay o no vale, la que está en curso', () => {
  expect(title(inUrl())).toBe('Ronda 3 En curso');
  query = 'de=avisos&ronda=4';
  expect(title(inUrl())).toBe('Ronda 4');
  expect(inUrl()).toMatch(/<input[^>]*checked=""[^>]*value="4"|<input[^>]*value="4"[^>]*checked=""/);
  query = 'ronda=99';
  expect(title(inUrl())).toBe('Ronda 3 En curso');
});

it('el título de la ronda puede recibir el foco', () => {
  expect(inUrl()).toMatch(/<h3[^>]*data-ronda="3"[^>]*tabindex="-1"/i);
});

it('en Administración no depende de la dirección', () => {
  query = 'ronda=4';
  expect(title(renderToStaticMarkup(<Rounds competitionId="c" rounds={rounds} initial={1} bracket={false} />))).toBe('Ronda 1');
});

it('el enlace a la ronda funciona como un enlace normal', () => {
  expect(renderToStaticMarkup(<RoundLink href="/app/competiciones/c?ronda=4#cruces" round={4}>Ver la ronda 4</RoundLink>))
    .toMatch(/href="\/app\/competiciones\/c\?ronda=4#cruces"/);
});

it('«Pasa» en las rondas intermedias y «Campeones» bajo la pareja que gana la final, en el cuadro y en el selector', () => {
  const played: ReadonlyArray<RoundView> = [
    { round: 1, name: 'Semifinales', fixtures: [fixture(1, { sides: [side('A', true), side('B')], done: true })] },
    { round: 2, name: 'Final', fixtures: [fixture(2, { sides: [side('A', true), side('C')], done: true, champions: 'Campeones' })] },
  ];
  const cup = text(renderToStaticMarkup(<Bracket competitionId="c" rounds={played} />));
  expect(cup).toMatch(/Semifinales .*A Dos Pasa .*Final .*A Dos Campeones .*C Uno/);
  expect(cup.match(/Pasa|Gana/g)).toEqual(['Pasa']);
  const picker = text(renderToStaticMarkup(<Rounds competitionId="c" rounds={played} initial={2} bracket />));
  expect(picker).toMatch(/A Dos Campeones/);
  expect(picker).not.toMatch(/Pasa|Gana/);
});

it('la fecha dice en qué punto está y el partido sabe volver a la competición', () => {
  const dated = fixture(3, { date: { matchId: 'm1', when: 'miércoles 6, 19:30', answer: 'tuya', text: 'Pendiente de tu respuesta', missing: null } });
  const html = renderToStaticMarkup(<Rounds competitionId="c" rounds={[{ round: 3, name: 'Ronda 3', fixtures: [dated] }]} initial={3} bracket={false} />);
  expect(html).toContain('href="/app/partidos/m1?de=c"');
  expect(text(html)).toMatch(/miércoles 6, 19:30 .*Pendiente de tu respuesta .*Contestar/);
});
