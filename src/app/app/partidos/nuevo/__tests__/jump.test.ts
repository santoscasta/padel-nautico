import { expect, it, vi } from 'vitest';
import { jumpTo } from '../jump';

/** Página con los controles indicados; el de `tipo` está dentro de un grupo plegado. */
function page(found: ReadonlyArray<string>) {
  const fold = { open: false };
  const box = { scrollIntoView: vi.fn() };
  const focus = vi.fn();
  const root = {
    querySelector: (selector: string) => (found.includes(selector)
      ? { focus: () => focus(selector), closest: (s: string) => (s === 'details' ? (selector.includes('tipo') ? fold : null) : box) } : null),
  } as unknown as ParentNode;
  return { root, fold, box, focus };
}

it('abre el grupo plegado y pone el foco en la opción elegida', () => {
  const p = page(['input[name="tipo"]:checked', 'input[name="cuenta"]:checked']);
  expect(jumpTo(['tipo', 'cuenta'], p.root)).toBe(true);
  expect(p.fold.open).toBe(true);
  expect(p.focus).toHaveBeenCalledWith('input[name="tipo"]:checked');
  expect(p.box.scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
});

it('si no hay nada elegido va a la primera opción libre, y si falta el control al siguiente', () => {
  const p = page(['input[name="hora"]:not(:disabled)']);
  expect(jumpTo(['dia', 'hora'], p.root)).toBe(true);
  expect(p.focus).toHaveBeenCalledWith('input[name="hora"]:not(:disabled)');
  expect(jumpTo(['nada'], p.root)).toBe(false);
});
