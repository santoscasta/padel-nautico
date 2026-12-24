import { afterEach, describe, expect, it, vi } from 'vitest';
import { adminEmails, getServerEnv, isDemo } from '../env';

const base = () => {
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://x.supabase.co');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon');
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service');
};
afterEach(() => vi.unstubAllEnvs());

describe('entorno', () => {
  it('devuelve las variables cuando están todas', () => {
    base();
    vi.stubEnv('RESEND_API_KEY', '');
    expect(getServerEnv()).toMatchObject({ NEXT_PUBLIC_APP_URL: 'http://localhost:3000', RESEND_API_KEY: undefined });
  });
  it('dice cuál falta', () => {
    base();
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '');
    expect(() => getServerEnv()).toThrow(/SUPABASE_SERVICE_ROLE_KEY/);
  });
  it('lee la lista de administradores sin importar mayúsculas ni espacios', () => {
    vi.stubEnv('ADMIN_EMAILS', ' Uno@Example.com, ,dos@example.com');
    expect(adminEmails()).toEqual(['uno@example.com', 'dos@example.com']);
  });
  it('no enciende el modo demo en un despliegue', () => {
    vi.stubEnv('PALA_DEMO', '1');
    vi.stubEnv('VERCEL', '');
    expect(isDemo()).toBe(true);
    vi.stubEnv('VERCEL', '1');
    expect(isDemo()).toBe(false);
    vi.stubEnv('VERCEL', '');
    vi.stubEnv('RAILWAY_ENVIRONMENT_ID', 'x');
    expect(isDemo()).toBe(false);
  });
});
