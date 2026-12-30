import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { memberIds } from '@/lib/competitions/view';
import { Club } from '@/lib/service/__tests__/competition-helpers';
import * as pairs from '@/lib/service/pairs';
import { Playing } from '../Playing';
import { Registration } from '../Registration';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
vi.mock('@/app/actions/competitions', () => ({}));

let club: Club;
beforeEach(() => { club = new Club(); });
const text = (html: string): string => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const peopleOf = async (ids: ReadonlyArray<string>) => new Map((await club.store.getMembers([...ids])).map((m) => [m.id, m]));

describe('en juego', () => {
  const show = async (id: string, who: string, from: string | null = null) => {
    const state = await club.state(id);
    const sources = { people: await peopleOf(memberIds(state)), viewer: { id: who, isAdmin: false }, matches: new Map(), now: club.now };
    return renderToStaticMarkup(<Playing state={state} sources={sources} from={from} />);
  };

  it('en la liga, los cruces van tras la tabla propia y antes que la del otro grupo', async () => {
    const id = await club.playing('liga', 10);
    const state = await club.state(id);
    const own = state.pairs.find((p) => p.players.includes('a1'))?.group === 0 ? ['A', 'B'] : ['B', 'A'];
    const html = await show(id, 'a1', 'avisos');
    // Son cinco en el grupo y su pareja descansa en la ronda 1: la ronda en curso y la de su cruce no coinciden.
    const titles = [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>|<h3[^>]*>(Grupo .)<\/h3>/g)].map((m) => m[1] ?? m[2]);
    expect(titles).toEqual([
      'Tu próximo cruce · Ronda 2', 'Clasificación', `Grupo ${own[0]}`, 'Todos los cruces', 'Clasificación del otro grupo', `Grupo ${own[1]}`,
    ]);
    expect(text(html)).toContain('Ronda en curso · 1');
    expect(html).toContain(`href="/app/competiciones/${id}?ronda=2&amp;de=avisos#cruces"`);
  });

  it('en el torneo se nombra la ronda y el enlace lleva al cuadro', async () => {
    const html = await show(await club.playing('torneo', 4), 'a1');
    expect(text(html)).toMatch(/Ronda en curso · Semifinales .*Tu próximo cruce · Semifinales .*Ver las semifinales/);
    expect(html).toMatch(/<h2 id="cruces"[^>]*>Cuadro<\/h2>/);
  });
});

describe('inscripción', () => {
  const show = async (id: string, who: string) => {
    const [state, me] = [await club.state(id), await club.store.getMember(who)];
    if (!me) throw new Error('no existe');
    return text(renderToStaticMarkup(await Registration({ deps: club.deps, state, people: await peopleOf(memberIds(state)), me })));
  };
  const VISIBLE = /Los socios verán/g;

  it('primero la propuesta recibida; elegir otra pareja queda detrás y el aviso sale una vez', async () => {
    const id = await club.create('liga');
    for (const x of ['x', 'y']) await club.member(x);
    expect(await show(id, 'y')).toContain('Inscribirme con mi pareja');
    await club.store.social.addCompanions('x', ['y']);
    await pairs.proposePair(club.deps, 'x', id, 'y');
    const html = await show(id, 'y');
    expect(html).toMatch(/X E\. te propone jugar en pareja\. Aceptar No, gracias .*Elegir otra pareja/);
    expect(html).not.toContain('Inscribirme con mi pareja');
    expect(html.match(VISIBLE)).toHaveLength(1);

    await pairs.inviteByLink(club.deps, 'y', id);
    const after = await show(id, 'y');
    expect(after).toMatch(/cancela antes la tuya\. No, gracias/);
    expect(after).not.toContain('Aceptar');
  });
});
