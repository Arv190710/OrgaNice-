export type DataMode = 'demo' | 'live';

// An explicit mode prevents installed credentials from silently changing how a
// browser's persisted sample records are interpreted.
export function getDataMode(): DataMode {
  return process.env.NEXT_PUBLIC_DATA_MODE === 'live' ? 'live' : 'demo';
}

export function getPublicSupabaseConfig(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key || /your[-_]|placeholder|example/i.test(url + key)) return null;
  try {
    const parsed = new URL(url);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
    if (parsed.username || parsed.password || parsed.search || parsed.hash || (parsed.pathname !== '/' && parsed.pathname !== '')) return null;
    if (parsed.protocol !== 'https:' && !(local && parsed.protocol === 'http:')) return null;
    // Only public Supabase keys belong here. A service-role JWT is never valid
    // browser configuration, even if it was accidentally put in the public slot.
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

export function getAppOrigin(): string | null {
  try {
    const url = new URL(process.env.NEXT_PUBLIC_APP_URL || '');
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (url.username || url.password || url.search || url.hash || url.pathname !== '/') return null;
    return url.protocol === 'https:' || (local && url.protocol === 'http:') ? url.origin : null;
  } catch { return null; }
}

export function isGoogleAuthEnabled(): boolean {
  return getDataMode() === 'live' && process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === 'true';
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
