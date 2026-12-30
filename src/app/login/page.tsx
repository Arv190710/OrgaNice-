import type { Metadata } from 'next';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { resolveGoogleAuthEnabled } from '@/lib/auth/server';
import { translate } from '@/lib/translations';
import { getServerLocale } from '@/lib/server/locale';
import { AuthenticationForm } from '@/components/auth/AuthenticationForm';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Sign in', robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; notice?: string }> }) {
  const [params, locale, googleAuthEnabled] = await Promise.all([
    searchParams,
    getServerLocale(),
    resolveGoogleAuthEnabled(),
  ]);
  const initialResult = params.error === 'confirmation'
    ? { error: translate(locale, 'systemPages.loginErrConfirmation') }
    : params.error === 'unavailable'
    ? { error: translate(locale, 'systemPages.loginErrUnavailable') }
    : params.notice === 'confirm-email' ? { message: translate(locale, 'systemPages.loginConfirmEmail') } : {};
  return (
    <AuthenticationForm
      initialResult={initialResult}
      authConfigured={Boolean(getPublicSupabaseConfig())}
      googleAuthEnabled={googleAuthEnabled}
    />
  );
}
