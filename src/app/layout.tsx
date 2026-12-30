import type { Metadata } from 'next';
import { Geist, JetBrains_Mono } from 'next/font/google';
import { AppShell } from '@/components/layout/AppShell';
import { ClockProvider } from '@/components/layout/Clock';
import { I18nProvider } from '@/lib/i18n';
import { getServerLocale } from '@/lib/server/locale';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { getAppOrigin } from '@/lib/auth/config';
import './globals.css';

const geist = Geist({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

const siteUrl = getAppOrigin() || 'https://organice.app';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'OrgaNice | Connector for Organizations, Promoters, and Organizing Committees',
    template: '%s | OrgaNice',
  },
  description:
    'Connect organizations, event promoters, sponsors, and organizing committees to discover events, confirm partnerships, recruit teams, and report outcomes transparently.',
  openGraph: {
    title: 'OrgaNice | Connector for Organizations, Promoters, and Organizing Committees',
    description:
      'Discover events, confirm promoter and sponsor partnerships, recruit organizing committees, and track outcomes transparently.',
    type: 'website',
    siteName: 'OrgaNice',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'OrgaNice | Connector for Organizations, Promoters, and Organizing Committees',
    description:
      'Connect organizations, promoters, and organizing committees in one accountable event and community hub.',
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [identity, initialLocale] = await Promise.all([getVerifiedIdentity(), getServerLocale()]);
  const liveViewer = identity ? {
    id: identity.userId,
    name: identity.profile.full_name,
    handle: identity.profile.handle || undefined,
    avatar: identity.profile.avatar_url,
    role: identity.profile.role,
    isPromoter: Boolean(identity.profile.is_promoter),
    isPersonalVerified: Boolean(identity.profile.is_personal_verified),
    promotionOrgId: identity.profile.promotion_org_id || null,
    interests: Array.isArray(identity.profile.event_preferences) ? identity.profile.event_preferences : [],
  } : null;
  // This server-only bootstrap value is serialized verbatim for hydration;
  // client renders read ClockContext and subsequent browser clock ticks.
  // eslint-disable-next-line react-hooks/purity
  const initialNow = Date.now();
  return (
    <html lang={initialLocale} translate="no" className={`${geist.variable} ${jetbrainsMono.variable}`}>
      <body className="notranslate min-h-screen bg-[var(--canvas-alabaster)] text-[var(--ink-primary)] flex flex-col font-sans">
        <I18nProvider initialLocale={initialLocale}><ClockProvider initialNow={initialNow}><AppShell liveViewer={liveViewer}>{children}</AppShell></ClockProvider></I18nProvider>
      </body>
    </html>
  );
}
