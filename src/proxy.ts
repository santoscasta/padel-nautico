import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, sessionOptions } from '@/lib/auth/cookies';
import { SESSION_DAYS } from '@/lib/auth/session-days';
import { canSignIn, isDemo } from '@/lib/env';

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
    `form-action 'self' https://accounts.google.com`,
  ].join('; ');
}

const inApp = (pathname: string): boolean => pathname === '/app' || pathname.startsWith('/app/');

/**
 * Al abrir una página de la app, la cookie vuelve a durar lo mismo que el primer día. No se toca en las acciones ni en las
 * cargas de fondo: su respuesta podría llegar después de un «Salir» y deshacerlo.
 */
function keepSession(request: NextRequest, response: NextResponse): void {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const opensPage = request.method === 'GET' && (request.headers.get('accept') ?? '').includes('text/html');
  if (token && opensPage && inApp(request.nextUrl.pathname)) response.cookies.set(SESSION_COOKIE, token, sessionOptions(SESSION_DAYS));
}

/** Primer filtro, sin consultar la base de datos: cada página vuelve a comprobar la sesión por su cuenta. */
function toLogin(request: NextRequest): NextResponse | null {
  const { pathname, search } = request.nextUrl;
  if (!inApp(pathname)) return null;
  if (!isDemo() && !canSignIn()) return null;
  if (request.cookies.has(isDemo() ? 'pala_demo' : SESSION_COOKIE)) return null;
  const url = request.nextUrl.clone();
  url.pathname = '/login';
  url.search = `?next=${encodeURIComponent(`${pathname}${search}`)}`;
  return NextResponse.redirect(url);
}

export function proxy(request: NextRequest): NextResponse {
  const nonce = generateNonce();
  const policy = contentPolicy(nonce);
  // Next lee el nonce de la cabecera de la petición para firmar sus propios scripts.
  const headers = new Headers(request.headers);
  headers.set('x-nonce', nonce);
  headers.set('content-security-policy', policy);

  const response = toLogin(request) ?? NextResponse.next({ request: { headers } });
  response.headers.set('content-security-policy', policy);
  keepSession(request, response);
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|.*\\.(?:png|jpg|svg|webp|ico)$).*)',
  ],
};
