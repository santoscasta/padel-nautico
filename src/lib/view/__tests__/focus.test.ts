import { describe, expect, it } from 'vitest';
import { focusAfter } from '../focus';

const element = (props: object = {}) => ({ isConnected: true, disabled: false, ...props }) as unknown as HTMLElement;
const body = element();
const content = element();
const page = (activeElement: HTMLElement | null) => ({ body, activeElement, getElementById: (id: string) => (id === 'contenido' ? content : null) }) as unknown as Document;

describe('foco al terminar una acción', () => {
  it('vuelve al botón que la lanzó si se había perdido', () => {
    const button = element();
    expect(focusAfter(button, page(body))).toBe(button);
    expect(focusAfter(button, page(null))).toBe(button);
  });

  it('va al contenido si ese botón ya no está o sigue apagado', () => {
    expect(focusAfter(element({ isConnected: false }), page(body))).toBe(content);
    expect(focusAfter(element({ disabled: true }), page(body))).toBe(content);
    expect(focusAfter(null, page(body))).toBe(content);
  });

  it('no lo mueve si ya está en otro sitio', () => {
    expect(focusAfter(element(), page(element()))).toBeNull();
  });
});
