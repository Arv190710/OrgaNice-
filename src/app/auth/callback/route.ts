import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { getPublicSupabaseConfig, resolveVercelRequestOrigin, safeReturnPath } from '@/lib/auth/config';
import type { Database } from '@/lib/auth/database';

export async function GET(request: NextRequest) {
  const baseOrigin = resolveVercelRequestOrigin(request.headers, request.nextUrl.origin) || request.url;
  const code = request.nextUrl.searchParams.get('code');
  const config = getPublicSupabaseConfig();

  if (code && config) {
    const cookiesToSet: Array<{ name: string; value: string; options: CookieOptions }> = [];
    const client = createServerClient<Database>(config.url, config.key, {
      global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(values) {
          cookiesToSet.push(...values);
        },
      },
    });
    try {
      const { error } = await client.auth.exchangeCodeForSession(code);
      if (!error) {
        const response = NextResponse.redirect(
          new URL(safeReturnPath(request.nextUrl.searchParams.get('next')), baseOrigin)
        );
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        response.headers.set('Cache-Control', 'private, no-store');
        return response;
      }
    } catch { /* Return the same generic retry path for provider and network failures. */ }
  }

  const response = NextResponse.redirect(new URL('/login?error=confirmation', baseOrigin));
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}
