import { NextResponse, type NextRequest } from 'next/server';
import { getServerAuthClient } from '@/lib/auth/server';
import { resolveRequestOrigin, safeReturnPath } from '@/lib/auth/config';

export async function GET(request: NextRequest) {
  const baseOrigin = resolveRequestOrigin(request.nextUrl.origin) || request.url;
  const code = request.nextUrl.searchParams.get('code');
  const client = await getServerAuthClient();
  if (code && client) {
    try {
      const { error } = await client.auth.exchangeCodeForSession(code);
      if (!error) {
        const response = NextResponse.redirect(new URL(safeReturnPath(request.nextUrl.searchParams.get('next')), baseOrigin));
        response.headers.set('Cache-Control', 'private, no-store');
        return response;
      }
    } catch { /* Return the same generic retry path for provider and network failures. */ }
  }
  const response = NextResponse.redirect(new URL('/login?error=confirmation', baseOrigin));
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}
