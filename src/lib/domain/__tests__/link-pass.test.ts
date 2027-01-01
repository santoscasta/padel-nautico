import { describe, expect, it } from 'vitest';
import { joinBlock, passText, waitBlock } from '../access';
import { eloOf } from '../level';
import type { Joiner } from '../match';
import { at, match } from './helpers';

const now = at('2026-12-24', '10:00');
const opts = { now, busyThatDay: false, hasLink: true };
const low: Joiner = { id: 'z', elo: eloOf(20), level: 20, gender: 'hombre' };
const range = { min: 30, max: 40 };

describe('entrar con el enlace de un partido abierto', () => {
  it('deja pasar a quien no es de ese nivel, y sin el enlace no', () => {
    const m = match(['a'], { range });
    expect(joinBlock(m, low, opts)).toBeNull();
    expect(joinBlock(m, low, { ...opts, hasLink: false })).toContain('Es para niveles');
    expect(passText(m, low, opts)).toContain('Es para niveles');
    expect(passText(m, low, { ...opts, hasLink: false })).toBeNull();
    expect(passText(match(['a'], { range: { min: 10, max: 70 } }), low, opts)).toBeNull();
  });
  it('deja pasar a un hombre a uno femenino', () => {
    const m = match(['a'], { kind: 'femenino', range });
    expect(joinBlock(m, low, opts)).toBeNull();
    expect(joinBlock(m, low, { ...opts, hasLink: false })).toBe('Es un partido femenino.');
  });
  it('en un mixto salta el nivel, pero cada pareja sigue siendo de una mujer y un hombre', () => {
    const m = match(['a'], { kind: 'mixto', range });
    expect(joinBlock(m, low, opts)).toBeNull();
    expect(joinBlock(m, { ...low, gender: 'nd' }, opts)).toContain('Editar perfil');
  });
  it('no salta un partido el mismo día, ni que falte el nivel, ni que esté completo', () => {
    const m = match(['a'], { range });
    expect(joinBlock(m, low, { ...opts, busyThatDay: true })).toContain('un turno por persona');
    expect(joinBlock(m, { ...low, elo: null }, opts)).toContain('cinco preguntas');
    expect(joinBlock(match(['a', 'b', 'c', 'd'], { range }), low, opts)).not.toBeNull();
  });
  it('también para la lista de espera, y cuando le toca ya no necesita el enlace', () => {
    const full = match(['a', 'b', 'c', 'd'], { range, kind: 'femenino' });
    expect(waitBlock(full, low, opts)).toBeNull();
    expect(waitBlock(full, low, { ...opts, hasLink: false })).not.toBeNull();
    const turn = match(['a', 'b', 'c'], { range, kind: 'femenino', waiting: [{ memberId: 'z', since: now, until: now + 1000 }] });
    expect(joinBlock(turn, low, { ...opts, hasLink: false })).toBeNull();
  });
});
