type Provider = 'github' | 'linkedin' | 'instagram' | 'x' | 'website';
const bases: Record<Exclude<Provider, 'website'>, string> = {
  github: 'https://github.com/', linkedin: 'https://www.linkedin.com/in/', instagram: 'https://www.instagram.com/',
  x: 'https://x.com/',
};

/** Accept historical handles and full URLs without producing relative or script links. */
export function profileLink(provider: Provider, value?: string): string | undefined {
  const text = value?.trim();
  if (!text) return undefined;
  const candidate = /^https?:\/\//i.test(text) ? text : provider === 'website'
    ? (/^[\w.-]+\.[a-z]{2,}(?:\/|$)/i.test(text) ? `https://${text}` : '')
    : (/^@?[a-z0-9_.-]+$/i.test(text) ? `${bases[provider]}${encodeURIComponent(text.replace(/^@/, ''))}` : '');
  try {
    const url = new URL(candidate);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : undefined;
  } catch { return undefined; }
}
