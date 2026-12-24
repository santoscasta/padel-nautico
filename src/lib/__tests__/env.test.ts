import { afterEach, describe, expect, it, vi } from 'vitest';
import { adminEmails, canSignIn, isDemo } from '../env';

afterEach(() => vi.unstubAllEnvs());

describe('entorno', () => {
  it('abre la entrada solo con la base de datos y el acceso de Google', () => {
    vi.stubEnv('DATABASE_URL', 'postgres://x');
    vi.stubEnv('GOOGLE_CLIENT_ID', 'id');
    vi.stubEnv('GOOGLE_CLIENT_SECRET', '');
    expect(canSignIn()).toBe(false);
    vi.stubEnv('GOOGLE_CLIENT_SECRET', 'secreto');
    expect(canSignIn()).toBe(true);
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
