import { NextRequest } from 'next/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { proxy } from '../proxy';

beforeEach(() => {
  vi.stubEnv('DATABASE_URL', 'x'); vi.stubEnv('GOOGLE_CLIENT_ID', 'x'); vi.stubEnv('GOOGLE_CLIENT_SECRET', 'x');
});
afterEach(() => vi.unstubAllEnvs());
const PAGE = 'text/html,application/xhtml+xml';
const visit = (headers: Record<string, string>, method = 'GET', path = '/app') =>
  proxy(new NextRequest(`https://padelnautico.es${path}`, { method, headers })).cookies.get('pala_sesion');
const COOKIE = 'pala_sesion=abc';

it('al abrir una página, la sesión del navegador vuelve a durar 90 días', () => {
  expect(visit({ cookie: COOKIE, accept: PAGE })).toMatchObject({ value: 'abc', maxAge: 90 * 86_400, httpOnly: true, sameSite: 'lax' });
});

it('no toca la sesión en las acciones ni en las cargas de fondo: podría deshacer un «Salir»', () => {
  expect(visit({ cookie: COOKIE, accept: PAGE }, 'POST')).toBeUndefined();
  expect(visit({ cookie: COOKIE, accept: '*/*' })).toBeUndefined();
  expect(visit({ accept: PAGE })).toBeUndefined();
});

it('no pisa la sesión nueva que se abre al volver de Google', () => {
  expect(visit({ cookie: COOKIE, accept: PAGE }, 'GET', '/auth/callback')).toBeUndefined();
});
