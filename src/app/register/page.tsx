import type { Metadata } from 'next';
import { getPublicSupabaseConfig, isGoogleAuthEnabled } from '@/lib/auth/config';
import { AuthenticationForm } from '@/components/auth/AuthenticationForm';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Create an account', robots: { index: false, follow: false } };

export default function RegisterPage() {
  return (
    <AuthenticationForm
      registering
      authConfigured={Boolean(getPublicSupabaseConfig())}
      googleAuthEnabled={isGoogleAuthEnabled()}
    />
  );
}
