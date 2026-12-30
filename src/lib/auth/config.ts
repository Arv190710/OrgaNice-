export type DataMode = 'live';

// Public production builds run exclusively against the live database service.
export function getDataMode(): DataMode {
  return 'live';
}

export function getPublicSupabaseConfig(): { url: string; key: string } | null {
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL)?.trim();
  const key = (process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)?.trim();
  if (!url || !key || /your[-_]|placeholder|example/i.test(url + key)) return null;
  try {
    const parsed = new URL(url);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
    if (parsed.username || parsed.password || parsed.search || parsed.hash || (parsed.pathname !== '/' && parsed.pathname !== '')) return null;
    if (parsed.protocol !== 'https:' && !(local && parsed.protocol === 'http:')) return null;
    // Only public anon/publishable keys belong here. A service-role JWT is never
    // valid here because user-scoped reads and writes must enforce RLS.
    if (key.startsWith('sb_secret_')) return null;
    if (!key.startsWith('sb_publishable_')) {
      const payload = key.split('.')[1];
      if (!payload) return null;
      const decoded = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
      if (decoded.role !== 'anon') return null;
    }
    return { url: parsed.origin, key };
  } catch { return null; }
}

function parseValidOrigin(raw: string | undefined | null): string | null {
  try {
    const url = new URL((raw || '').trim());
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (url.username || url.password || url.search || url.hash || url.pathname !== '/') return null;
    return url.protocol === 'https:' || (local && url.protocol === 'http:') ? url.origin : null;
  } catch { return null; }
}

function parseVercelHost(host: string | undefined): string | null {
  const trimmed = (host || '').trim();
  if (!trimmed) return null;
  return parseValidOrigin(trimmed.startsWith('http://') || trimmed.startsWith('https://') ? trimmed : `https://${trimmed}`);
}

export function getAppOrigin(): string | null {
  const explicitAppUrl = (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL)?.trim();
  if (explicitAppUrl) return parseValidOrigin(explicitAppUrl);

  const explicitSiteUrl = (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL)?.trim();
  if (explicitSiteUrl) return parseValidOrigin(explicitSiteUrl);

  if (process.env.VERCEL_ENV === 'production') {
    const prodOrigin = parseVercelHost(process.env.VERCEL_PROJECT_PRODUCTION_URL);
    if (prodOrigin) return prodOrigin;
  }
  return parseVercelHost(process.env.VERCEL_URL) || parseVercelHost(process.env.VERCEL_BRANCH_URL);
}

export function resolveRequestOrigin(requestOrigin?: string | null): string | null {
  const explicitAppUrl = (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL)?.trim();
  if (explicitAppUrl) return parseValidOrigin(explicitAppUrl);

  const candidateOrigins = [
    parseValidOrigin(process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL),
    parseVercelHost(process.env.VERCEL_PROJECT_PRODUCTION_URL),
    parseVercelHost(process.env.VERCEL_URL),
    parseVercelHost(process.env.VERCEL_BRANCH_URL),
  ].filter((value): value is string => Boolean(value));

  const parsedRequest = parseValidOrigin(requestOrigin);
  if (parsedRequest && candidateOrigins.includes(parsedRequest)) {
    return parsedRequest;
  }
  return getAppOrigin();
}

export function resolveVercelRequestOrigin(
  headerSource: Pick<Headers, 'get'>,
  fallbackOrigin?: string | null
): string | null {
  if (process.env.VERCEL === '1') {
    const forwardedHost = (headerSource.get('x-forwarded-host') || headerSource.get('host') || '')
      .split(',')[0]
      ?.trim();
    const proto = (headerSource.get('x-forwarded-proto') || 'https').split(',')[0]?.trim().toLowerCase();
    const candidate = parseValidOrigin(forwardedHost && proto === 'https' ? `https://${forwardedHost}` : null);
    const requestOrigin = parseValidOrigin(headerSource.get('origin') || fallbackOrigin);
    if (candidate && (!requestOrigin || requestOrigin === candidate)) {
      return candidate;
    }
  }
  return resolveRequestOrigin(headerSource.get('origin') || fallbackOrigin);
}

export function isGoogleAuthEnabled(): boolean {
  return (process.env.GOOGLE_AUTH_ENABLED || process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED) === 'true';
}

export function safeReturnPath(value: unknown, fallback = '/account'): string {
  if (typeof value !== 'string' || value.length > 2048 || !value.startsWith('/') || value.startsWith('//')) return fallback;
  try {
    const decoded = decodeURIComponent(value);
    if (decoded.startsWith('//') || /[\\\u0000-\u0020\u007f]/.test(decoded)) return fallback;
    const url = new URL(value, 'https://organice.invalid');
    return url.origin === 'https://organice.invalid' ? url.pathname + url.search + url.hash : fallback;
  } catch { return fallback; }
}
