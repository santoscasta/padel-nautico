import { describe, expect, it } from 'vitest';
import { cameFrom, competitionIn, follow, originOf, withOrigin } from '../origin';

const ID = '00000000-0000-4000-8000-000000000001';

describe('volver al punto de partida', () => {
  it('el enlace dice de dónde se viene, con o sin más datos', () => {
    expect(withOrigin('/app/partidos/x', 'avisos')).toBe('/app/partidos/x?de=avisos');
    expect(withOrigin('/app/partidos/x?tarea=pista#pista', 'mis-partidos')).toBe('/app/partidos/x?tarea=pista&de=mis-partidos#pista');
  });
  it('solo reconoce pantallas conocidas', () => {
    expect(originOf('mis-partidos')).toEqual({ href: '/app/mis-partidos', name: 'Mis partidos' });
    expect([originOf('https://malo.example'), originOf('constructor'), originOf(undefined), originOf(['avisos'])]).toEqual([null, null, null, null]);
    expect([competitionIn(ID), competitionIn('avisos'), competitionIn(3)]).toEqual([ID, null, null]);
  });
});

describe('el rastro de la visita', () => {
  const walk = (...urls: ReadonlyArray<string>) => urls.reduce((trail, url) => follow(trail, url), [] as ReadonlyArray<string>);
  it('vuelve en el historial solo si la pantalla anterior es esa', () => {
    expect(cameFrom(walk('/app?dia=2027-01-02&todos=1', '/app/partidos/x'), '/app?dia=2027-01-02')).toBe(true);
    expect(cameFrom(walk('/app/avisos', '/app/partidos/x'), '/app')).toBe(false);
    expect(cameFrom(walk('/app/partidos/x'), '/app')).toBe(false);
  });
  it('ir y volver no deja vueltas', () => {
    const trail = follow(walk('/app/mis-partidos', '/app/partidos/x', '/app/socios/y'), '/app/partidos/x', true);
    expect(trail).toEqual(['/app/mis-partidos', '/app/partidos/x']);
    expect(cameFrom(trail, '/app/mis-partidos')).toBe(true);
  });
  it('si se llega por un enlace, «atrás» no serviría y se usa el enlace', () => {
    const trail = walk('/app/mis-partidos', '/app/partidos/x', '/app/partidos/x/resultado', '/app/partidos/x');
    expect(cameFrom(trail, '/app/mis-partidos')).toBe(false);
  });
});
