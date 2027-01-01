import { NextResponse, type NextRequest } from 'next/server';
import { ATTEMPT_COOKIE, ATTEMPT_OPTIONS, SESSION_COOKIE, sessionOptions } from '@/lib/auth/cookies';
import { finishGoogle, readAttempt } from '@/lib/auth/google';
import { SESSION_DAYS } from '@/lib/auth/session-days';
import { openSession } from '@/lib/auth/sessions';
import { appUrl, canSignIn } from '@/lib/env';
import { safePath } from '@/lib/safe-path';
import { getDb } from '@/lib/store/db';

// Detrás del servidor de Railway, `request.url` lleva la dirección interna: se usa siempre la pública.
function goTo(path: string): NextResponse {
  const response = NextResponse.redirect(new URL(path, appUrl()));
  response.cookies.set(ATTEMPT_COOKIE, '', { ...ATTEMPT_OPTIONS, maxAge: 0 });
  return response;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const attempt = readAttempt(request.cookies.get(ATTEMPT_COOKIE)?.value);
  const next = safePath(attempt?.next ?? null);
  const failed = () => goTo(`/login?error=1&next=${encodeURIComponent(next)}`);
  if (!attempt || !canSignIn()) return failed();
  try {
    const token = await openSession(getDb(), await finishGoogle(request.nextUrl.search, attempt));
    const response = goTo(next);
    response.cookies.set(SESSION_COOKIE, token, sessionOptions(SESSION_DAYS));
    return response;
  } catch (err: unknown) {
    console.error('[entrada]', err instanceof Error ? err.message : 'desconocido');
    return failed();
  }
}
