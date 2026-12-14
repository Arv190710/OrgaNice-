import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/structured-data';

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/events', '/partners', '/organizations', '/feed', '/journals'],
      disallow: [
        '/api/',
        '/auth/',
        '/account',
        '/settings',
        '/onboarding',
        '/dashboard/',
        '/connections',
        '/events/new',
        '/events/*/manage',
        '/events/*/journal',
        '/org/*/manage',
        '/posts/*/edit',
      ],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
