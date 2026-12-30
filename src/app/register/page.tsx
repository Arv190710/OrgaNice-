import type { Metadata } from 'next';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { resolveGoogleAuthEnabled } from '@/lib/auth/server';
import { AuthenticationForm } from '@/components/auth/AuthenticationForm';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Create an account', robots: { index: false, follow: false } };

export default async function RegisterPage() {
  return (
    <AuthenticationForm
      registering
      authConfigured={Boolean(getPublicSupabaseConfig())}
      googleAuthEnabled={await resolveGoogleAuthEnabled()}
    />
  );
}
