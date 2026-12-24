import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIES } from './cookies';

/** Renueva la sesión y manda a la entrada a quien abra /app sin ella. `headers` son los de la petición. */
export async function updateSession(request: NextRequest, headers: Headers): Promise<NextResponse> {
  const next = () => {
    const forwarded = new Headers(headers);
    const cookie = request.headers.get('cookie');
    if (cookie) forwarded.set('cookie', cookie);
    return NextResponse.next({ request: { headers: forwarded } });
  };
  let response = next();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: SESSION_COOKIES,
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = next();
          for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        },
      },
    },
  );

  const { data: { user } } = await supabase.auth.getUser();
  return user ? response : (toLogin(request) ?? response);
}

export function toLogin(request: NextRequest): NextResponse | null {
  const { pathname, search } = request.nextUrl;
  if (pathname !== '/app' && !pathname.startsWith('/app/')) return null;
  const url = request.nextUrl.clone();
  url.pathname = '/login';
  url.search = `?next=${encodeURIComponent(`${pathname}${search}`)}`;
  return NextResponse.redirect(url);
}
