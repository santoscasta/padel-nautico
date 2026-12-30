import type { KeyboardEvent } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { pressWithSpace, SwitchLink } from '../SwitchLink';

const press = (key: string, repeat = false) => {
  const click = vi.fn();
  const preventDefault = vi.fn();
  pressWithSpace({ key, repeat, preventDefault, currentTarget: { click } } as unknown as KeyboardEvent<HTMLAnchorElement>);
  return { click, preventDefault };
};

it('la barra espaciadora lo cambia y no baja la página', () => {
  const { click, preventDefault } = press(' ');
  expect(click).toHaveBeenCalledOnce();
  expect(preventDefault).toHaveBeenCalledOnce();
});

it('con la barra mantenida solo cambia una vez', () => {
  const { click, preventDefault } = press(' ', true);
  expect(click).not.toHaveBeenCalled();
  expect(preventDefault).toHaveBeenCalledOnce();
});

it('las demás teclas siguen igual', () => {
  const { click, preventDefault } = press('Enter');
  expect(click).not.toHaveBeenCalled();
  expect(preventDefault).not.toHaveBeenCalled();
});

it('se anuncia como interruptor', () => {
  expect(renderToStaticMarkup(<SwitchLink href="/app" on>Solo los que puedo jugar</SwitchLink>)).toMatch(/role="switch"[^>]*aria-checked="true"/);
});
