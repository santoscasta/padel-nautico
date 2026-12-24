/** Entrada con Google (OpenID Connect). La biblioteca comprueba emisor, destinatario, caducidad, `state` y `nonce`. */
import * as oidc from 'openid-client';
import { z } from 'zod';
import { appUrl } from '@/lib/env';
import type { GoogleProfile } from './sessions';

const ISSUER = new URL('https://accounts.google.com');
const MAX_NAME = 120;
const callbackUrl = (): string => `${appUrl()}/auth/callback`;

/** Lo que hay que recordar mientras la persona está en Google. */
const AttemptSchema = z.object({ state: z.string(), nonce: z.string(), verifier: z.string(), next: z.string() });
export type Attempt = Readonly<z.infer<typeof AttemptSchema>>;

export function readAttempt(raw: string | undefined): Attempt | null {
  try {
    return AttemptSchema.parse(JSON.parse(raw ?? ''));
  } catch {
    // Cookie caducada o manipulada: se vuelve a empezar.
    return null;
  }
}

let config: Promise<oidc.Configuration> | null = null;
function google(): Promise<oidc.Configuration> {
  config ??= oidc.discovery(ISSUER, process.env.GOOGLE_CLIENT_ID ?? '', process.env.GOOGLE_CLIENT_SECRET)
    .catch((e: unknown) => {
      config = null;
      throw e;
    });
  return config;
}

export async function startGoogle(next: string): Promise<Readonly<{ url: string; attempt: Attempt }>> {
  const attempt: Attempt = { state: oidc.randomState(), nonce: oidc.randomNonce(), verifier: oidc.randomPKCECodeVerifier(), next };
  const url = oidc.buildAuthorizationUrl(await google(), {
    redirect_uri: callbackUrl(), scope: 'openid email profile', prompt: 'select_account',
    state: attempt.state, nonce: attempt.nonce,
    code_challenge: await oidc.calculatePKCECodeChallenge(attempt.verifier), code_challenge_method: 'S256',
  });
  return { url: url.href, attempt };
}

export function profileFrom(claims: Readonly<Record<string, unknown>>): GoogleProfile {
  // Sin comprobar por Google, un correo no vale para identificar a nadie, y menos a quien administra.
  const email = claims.email_verified === true && typeof claims.email === 'string' ? claims.email.toLowerCase() : null;
  return { googleId: String(claims.sub), email, name: typeof claims.name === 'string' ? claims.name.slice(0, MAX_NAME) : null };
}

/** `search` son los parámetros con los que vuelve de Google. */
export async function finishGoogle(search: string, attempt: Attempt): Promise<GoogleProfile> {
  const tokens = await oidc.authorizationCodeGrant(await google(), new URL(`${callbackUrl()}${search}`), {
    pkceCodeVerifier: attempt.verifier, expectedState: attempt.state, expectedNonce: attempt.nonce, idTokenExpected: true,
  });
  const claims = tokens.claims();
  if (!claims) throw new Error('Google no ha devuelto la identidad');
  return profileFrom(claims);
}
