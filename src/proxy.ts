import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { getPublicSupabaseConfig } from './lib/auth/config';
import type { Database } from './lib/auth/database';

const PROTECTED_PREFIXES = [
  '/account',
  '/settings',
  '/onboarding',
  '/saved',
  '/dashboard/org',
  '/dashboard/admin',
  '/notula',
  '/identity/verification',
  '/identity/review',
  '/connections',
  '/events/new',
];

const PROTECTED_PATTERNS = [
  /^\/org\/[^/]+\/manage(?:\/|$)/,
  /^\/events\/[^/]+\/(?:manage|journal)(?:\/|$)/,
  /^\/posts\/[^/]+\/edit(?:\/|$)/,
];

function requiresAuthentication(pathname: string): boolean {
  if (
    PROTECTED_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    )
  ) {
    return true;
  }
  return PROTECTED_PATTERNS.some((pattern) => pattern.test(pathname));
}

function applySecurityHeaders(response: NextResponse) {
  response.headers.set('Cache-Control', 'private, no-store');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), browsing-topics=()');
  response.headers.set('X-DNS-Prefetch-Control', 'off');
  return response;
}

export async function proxy(request: NextRequest) {
  const config = getPublicSupabaseConfig();
  if (!config) {
    if (requiresAuthentication(request.nextUrl.pathname)) {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.search = '';
      url.searchParams.set('error', 'unavailable');
      return applySecurityHeaders(NextResponse.redirect(url));
    }
    return applySecurityHeaders(NextResponse.next());
  }

  let response = NextResponse.next({ request });
  const client = createServerClient<Database>(config.url, config.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(values, headers) {
        values.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        values.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([name, value]) => response.headers.set(name, value));
      },
    },
  });
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user && requiresAuthentication(request.nextUrl.pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.search = '';
    url.searchParams.set('next', request.nextUrl.pathname + request.nextUrl.search);
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return applySecurityHeaders(redirect);
  }

  if (user && request.nextUrl.pathname === '/') {
    const url = request.nextUrl.clone();
    url.pathname = '/feed';
    url.search = '';
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return applySecurityHeaders(redirect);
  }
  
  return applySecurityHeaders(response);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|images/).*)'],
};
