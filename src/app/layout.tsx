import type { Metadata } from 'next';
import { Geist, JetBrains_Mono } from 'next/font/google';
import { AppShell } from '@/components/layout/AppShell';
import { ClockProvider } from '@/components/layout/Clock';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { getDataMode } from '@/lib/auth/config';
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

export const metadata: Metadata = {
  title: { default: 'OrgaNice — Campus & Community Opportunity Hub', template: '%s | OrgaNice' },
  description: 'Discover campus events, meet student organizations, and collaborate with your community through OrgaNice.',
  openGraph: {
    title: 'OrgaNice — Campus & Community Opportunity Hub',
    description: 'Campus events, student organizations, and community opportunities.',
    type: 'website',
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const identity = getDataMode() === 'live' ? await getVerifiedIdentity() : null;
  const liveViewer = identity ? { id: identity.userId, name: identity.profile.full_name, avatar: identity.profile.avatar_url, role: identity.profile.role } : null;
  // This server-only bootstrap value is serialized verbatim for hydration;
  // client renders read ClockContext and subsequent browser clock ticks.
  // eslint-disable-next-line react-hooks/purity
  const initialNow = Date.now();
  return (
    <html lang="en" className={`${geist.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[var(--canvas-alabaster)] text-[var(--ink-primary)] flex flex-col font-sans">
        <ClockProvider initialNow={initialNow}><AppShell liveViewer={liveViewer}>{children}</AppShell></ClockProvider>
      </body>
    </html>
  );
}
