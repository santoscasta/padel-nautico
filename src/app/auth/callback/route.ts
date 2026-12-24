import { NextResponse, type NextRequest } from 'next/server';
import { appUrl } from '@/lib/env';
import { safePath } from '@/lib/safe-path';
import { createServerSupabase } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get('code');
  const next = safePath(searchParams.get('next'));
  // Detrás del servidor de Railway, `request.url` lleva la dirección interna.
  const origin = appUrl();
  const failed = NextResponse.redirect(new URL(`/login?error=1&next=${encodeURIComponent(next)}`, origin));
  if (!code) return failed;
  try {
    const supabase = await createServerSupabase();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    return error ? failed : NextResponse.redirect(new URL(next, origin));
  } catch (err: unknown) {
    console.error('[auth/callback]', err instanceof Error ? err.message : 'desconocido');
    return failed;
  }
}
