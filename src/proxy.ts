import { NextResponse, type NextRequest } from 'next/server';
import { toLogin, updateSession } from '@/lib/supabase/middleware';

function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

function contentPolicy(nonce: string): string {
  const dev = process.env.NODE_ENV === 'development';
  return [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}'${dev ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob:`,
    `font-src 'self'`,
    `connect-src 'self'${dev ? ' ws:' : ''}`,
    `frame-src 'none'`,
    `frame-ancestors 'none'`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self' https://*.supabase.co https://accounts.google.com`,
  ].join('; ');
}

async function route(request: NextRequest, headers: Headers): Promise<NextResponse> {
  if (process.env.PALA_DEMO === '1' && !process.env.VERCEL) {
    const known = request.cookies.has('pala_demo');
    return (known ? null : toLogin(request)) ?? NextResponse.next({ request: { headers } });
  }
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.next({ request: { headers } });
  }
  // Si Supabase falla no se tumba la web entera: cada página vuelve a comprobar la sesión por su cuenta.
  try {
    return await updateSession(request, headers);
  } catch (err: unknown) {
    console.error('[proxy] no se ha podido renovar la sesión:', err instanceof Error ? err.message : 'desconocido');
    return NextResponse.next({ request: { headers } });
  }
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const nonce = generateNonce();
  const policy = contentPolicy(nonce);
  // Next lee el nonce de la cabecera de la petición para firmar sus propios scripts.
  const headers = new Headers(request.headers);
  headers.set('x-nonce', nonce);
  headers.set('content-security-policy', policy);

  const response = await route(request, headers);
  response.headers.set('content-security-policy', policy);
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|.*\\.(?:png|jpg|svg|webp|ico)$).*)',
  ],
};
