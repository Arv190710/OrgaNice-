import type { Metadata } from 'next';
import { getPublicSupabaseConfig, isGoogleAuthEnabled } from '@/lib/auth/config';
import { AuthenticationForm } from '@/components/auth/AuthenticationForm';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Sign in', robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; notice?: string }> }) {
  const params = await searchParams;
  const initialResult = params.error === 'confirmation'
    ? { error: 'The confirmation link could not be completed. Request a new link or try signing in.' }
    : params.error === 'unavailable'
    ? { error: 'Account sign-in is temporarily unavailable. Check server configuration.' }
    : params.notice === 'confirm-email' ? { message: 'Check your email for a confirmation link, then sign in.' } : {};
  return (
    <AuthenticationForm
      initialResult={initialResult}
      authConfigured={Boolean(getPublicSupabaseConfig())}
      googleAuthEnabled={isGoogleAuthEnabled()}
    />
  );
}
