/** Entrada completa contra un Google simulado que firma sus respuestas de verdad. */
import { createHash, createSign, generateKeyPairSync } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ISSUER = 'https://accounts.google.com';
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const b64 = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString('base64url');
const json = (body: unknown): Response => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });

let claims: Record<string, unknown>;
let challenge: string;
const idToken = (): string => {
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64({ alg: 'RS256', kid: 'k' })}.${b64({ iss: ISSUER, aud: 'cliente', sub: 'g-1', iat: now, exp: now + 300, ...claims })}`;
  return `${body}.${createSign('RSA-SHA256').update(body).sign(privateKey, 'base64url')}`;
};

async function fakeGoogle(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  const url = String(input instanceof Request ? input.url : input);
  if (url.includes('openid-configuration')) {
    return json({
      issuer: ISSUER, authorization_endpoint: `${ISSUER}/o/oauth2/v2/auth`, token_endpoint: 'https://oauth2.googleapis.com/token',
      jwks_uri: 'https://www.googleapis.com/oauth2/v3/certs', response_types_supported: ['code'],
      id_token_signing_alg_values_supported: ['RS256'], authorization_response_iss_parameter_supported: true,
    });
  }
  if (url.endsWith('/certs')) return json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k', alg: 'RS256', use: 'sig' }] });
  const verifier = new URLSearchParams(String(init?.body)).get('code_verifier') ?? '';
  expect(createHash('sha256').update(verifier).digest('base64url')).toBe(challenge);
  return json({ access_token: 'a', token_type: 'Bearer', expires_in: 300, id_token: idToken() });
}

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal('fetch', fakeGoogle);
  vi.stubEnv('GOOGLE_CLIENT_ID', 'cliente');
  vi.stubEnv('GOOGLE_CLIENT_SECRET', 'secreto');
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://pala.example.com');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

async function start() {
  const google = await import('../google');
  const { url, attempt } = await google.startGoogle('/app');
  const params = new URL(url).searchParams;
  challenge = params.get('code_challenge') ?? '';
  claims = { nonce: attempt.nonce, email: 'Ana@Example.com', email_verified: true, name: 'Ana' };
  const back = (state = attempt.state) => google.finishGoogle(`?code=c&state=${state}&iss=${encodeURIComponent(ISSUER)}`, attempt);
  return { ...google, url, params, attempt, back };
}

describe('entrada con Google', () => {
  it('lleva a Google con la dirección de vuelta y reconoce a la persona', async () => {
    const { url, params, back } = await start();
    expect(url.startsWith(`${ISSUER}/`)).toBe(true);
    expect(params.get('redirect_uri')).toBe('https://pala.example.com/auth/callback');
    expect(await back()).toEqual({ googleId: 'g-1', email: 'ana@example.com', name: 'Ana' });
  });

  it('rechaza una vuelta que no corresponde a este intento', async () => {
    const { back } = await start();
    await expect(back('otro')).rejects.toThrow();
    claims = { ...claims, nonce: 'otro' };
    await expect(back()).rejects.toThrow();
  });

  it('rechaza una identidad emitida para otra app', async () => {
    const { back } = await start();
    claims = { ...claims, aud: 'otra-app' };
    await expect(back()).rejects.toThrow();
  });

  it('no se fía de un correo sin comprobar', async () => {
    const { profileFrom } = await start();
    expect(profileFrom({ sub: 'g', email: 'admin@example.com', email_verified: false })).toEqual({ googleId: 'g', email: null, name: null });
    expect(profileFrom({ sub: 'g', email: 'admin@example.com' }).email).toBeNull();
  });

  it('descarta un intento guardado que no se entiende', async () => {
    const { readAttempt, attempt } = await start();
    expect(readAttempt(JSON.stringify(attempt))).toEqual(attempt);
    expect([readAttempt(undefined), readAttempt('{'), readAttempt('{"state":"x"}')]).toEqual([null, null, null]);
  });
});
