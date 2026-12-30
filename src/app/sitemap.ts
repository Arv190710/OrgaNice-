import type { MetadataRoute } from 'next';
import { createServerClient } from '@supabase/ssr';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import type { Database } from '@/lib/auth/database';
import { getSiteUrl } from '@/lib/structured-data';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const baseEntries: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, changeFrequency: 'daily', priority: 1.0 },
    { url: `${siteUrl}/events`, changeFrequency: 'hourly', priority: 0.9 },
    { url: `${siteUrl}/topics`, changeFrequency: 'daily', priority: 0.85 },
    { url: `${siteUrl}/archives`, changeFrequency: 'daily', priority: 0.85 },
    { url: `${siteUrl}/partners`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${siteUrl}/organizations`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${siteUrl}/feed`, changeFrequency: 'hourly', priority: 0.7 },
    { url: `${siteUrl}/login`, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${siteUrl}/register`, changeFrequency: 'monthly', priority: 0.3 },
  ];

  const config = getPublicSupabaseConfig();
  if (!config) {
    return baseEntries;
  }

  try {
    const client = createServerClient<Database>(config.url, config.key, {
      cookies: { getAll: () => [], setAll() {} },
    });
    const [{ data: events }, { data: organizations }] = await Promise.all([
      client.rpc('visible_events', {
        search_text: '',
        category_filter: 'ALL',
        location_filter: 'ALL',
        fee_filter: 'ALL',
        period_filter: 'UPCOMING',
        page_size: 50,
      }),
      client.rpc('visible_organizations', {
        search_text: '',
        category_filter: 'ALL',
        verified_only: false,
        recruiting_only: false,
        page_size: 50,
      }),
    ]);

    const dynamicEntries: MetadataRoute.Sitemap = [];
    for (const evt of events || []) {
      if (evt.is_public) {
        dynamicEntries.push({
          url: `${siteUrl}/events/${evt.id}`,
          changeFrequency: 'daily',
          priority: 0.8,
        });
      }
    }
    for (const org of organizations || []) {
      if (org.isPublic) {
        dynamicEntries.push({
          url: `${siteUrl}/org/${org.slug}`,
          changeFrequency: 'weekly',
          priority: 0.7,
        });
      }
    }
    return [...baseEntries, ...dynamicEntries];
  } catch {
    return baseEntries;
  }
}
