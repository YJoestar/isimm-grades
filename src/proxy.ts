import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { composeTimeoutFetch } from '@/lib/supabase/fetch';

const NO_STORE_PATHS = ['/account', '/name-select', '/sign-in', '/sign-up'];

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  let response = NextResponse.next({ request });

  if (url && key) {
    const supabase = createServerClient(url, key, {
      global: { fetch: composeTimeoutFetch(5000) },
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headersToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
          // Forward @supabase/ssr cache-prevention headers (private, no-store, etc.)
          // so refreshed auth cookies are never served from a shared cache.
          Object.entries(headersToSet).forEach(([headerKey, value]) => {
            response.headers.set(headerKey, value);
          });
        },
      },
    });
    try {
      // Verifies JWT claims (refreshing expired tokens via refresh cookie and
      // checking signature/Auth server) and persists rotated cookies.
      await supabase.auth.getClaims();
    } catch {
      // Network/Auth outage: do not treat as authenticated.
    }
  }

  const { pathname } = request.nextUrl;
  const isProtectedPage =
    NO_STORE_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`)) ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/api/');
  if (isProtectedPage) {
    response.headers.set('Cache-Control', 'private, no-store');
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }
  if (
    pathname === '/sign-in' ||
    pathname === '/sign-up' ||
    pathname === '/name-select' ||
    pathname.startsWith('/api/names/')
  ) {
    response.headers.set('Referrer-Policy', 'no-referrer');
  }
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
