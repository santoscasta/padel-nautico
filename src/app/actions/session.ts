'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ATTEMPT_COOKIE, ATTEMPT_OPTIONS, SESSION_COOKIE } from '@/lib/auth/cookies';
import { startGoogle } from '@/lib/auth/google';
import { closeSession } from '@/lib/auth/sessions';
import { DEMO_LOGINS } from '@/lib/demo/seed';
import { canSignIn, isDemo } from '@/lib/env';
import { safePath } from '@/lib/safe-path';
import { DEMO_COOKIE } from '@/lib/session';
import { getDb } from '@/lib/store/db';

async function googleUrl(next: string): Promise<string | null> {
  if (!canSignIn()) return null;
  try {
    const { url, attempt } = await startGoogle(next);
    (await cookies()).set(ATTEMPT_COOKIE, JSON.stringify(attempt), ATTEMPT_OPTIONS);
    return url;
  } catch (e: unknown) {
    console.error('[entrada]', e instanceof Error ? e.message : 'desconocido');
    return null;
  }
}

export async function signIn(form: FormData): Promise<void> {
  const next = safePath(String(form.get('next') ?? ''));
  redirect((await googleUrl(next)) ?? `/login?error=1&next=${encodeURIComponent(next)}`);
}

/** Solo en el modo demo local. */
export async function signInDemo(form: FormData): Promise<void> {
  const id = String(form.get('id') ?? '');
  if (!isDemo() || !DEMO_LOGINS.some((l) => l.id === id)) redirect('/login');
  (await cookies()).set(DEMO_COOKIE, id, { httpOnly: true, sameSite: 'lax', path: '/' });
  redirect(safePath(String(form.get('next') ?? '')));
}

export async function signOut(): Promise<never> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  jar.delete(DEMO_COOKIE);
  jar.delete(SESSION_COOKIE);
  if (token && !isDemo()) await closeSession(getDb(), token);
  redirect('/login');
}
