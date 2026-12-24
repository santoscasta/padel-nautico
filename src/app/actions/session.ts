'use server';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { DEMO_LOGINS } from '@/lib/demo/seed';
import { appUrl, isDemo } from '@/lib/env';
import { safePath } from '@/lib/safe-path';
import { DEMO_COOKIE } from '@/lib/session';
import { createServerSupabase } from '@/lib/supabase/server';

async function googleUrl(next: string): Promise<string | null> {
  try {
    const origin = (await headers()).get('origin') ?? appUrl();
    const supabase = await createServerSupabase();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`, skipBrowserRedirect: true },
    });
    return error ? null : data.url;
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
  if (isDemo()) (await cookies()).delete(DEMO_COOKIE);
  else await (await createServerSupabase()).auth.signOut();
  redirect('/login');
}
