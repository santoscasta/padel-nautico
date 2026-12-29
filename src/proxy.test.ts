import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { proxy } from './proxy';

describe('proxy', () => {
  beforeEach(() => {
    vi.stubEnv('DATABASE_URL', '');
    vi.stubEnv('PALA_DEMO', '');
  });
  afterEach(() => vi.unstubAllEnvs());

  it('pasa a Next el mismo nonce que publica en la política, para que sus scripts no se bloqueen', () => {
    const res = proxy(new NextRequest('https://pala.example.com/'));
    const policy = res.headers.get('content-security-policy');
    expect(policy).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+'/);
    expect(policy).not.toMatch(/unsafe-eval/);
    expect(res.headers.get('x-middleware-request-content-security-policy')).toBe(policy);
  });

  it('cambia de nonce en cada petición', () => {
    const [a, b] = [1, 2].map(() => proxy(new NextRequest('https://pala.example.com/')));
    expect(a.headers.get('content-security-policy')).not.toBe(b.headers.get('content-security-policy'));
  });

  it('manda a la entrada a quien abre la app sin sesión y recuerda adónde iba', () => {
    vi.stubEnv('PALA_DEMO', '1');
    vi.stubEnv('VERCEL', '');
    const res = proxy(new NextRequest('http://localhost/app/partidos/1?c=x'));
    expect(res.headers.get('location')).toBe('http://localhost/login?next=%2Fapp%2Fpartidos%2F1%3Fc%3Dx');
  });

  it('sin demostración exige la cookie de sesión', () => {
    for (const key of ['DATABASE_URL', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET']) vi.stubEnv(key, 'x');
    const open = (cookie?: string) => proxy(new NextRequest('http://localhost/app', cookie ? { headers: { cookie } } : {}));
    expect(open().headers.get('location')).toBe('http://localhost/login?next=%2Fapp');
    expect(open('pala_sesion=x').headers.get('location')).toBeNull();
  });
});
