'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getServerAuthClient, resolveGoogleAuthEnabled } from '@/lib/auth/server';
import { resolveRequestOrigin, safeReturnPath } from '@/lib/auth/config';
import { credentialsSchema } from '@/lib/auth/validation';
import { checkRateLimit, getClientIdentifier } from '@/lib/server/rate-limit';

export type AuthResult = { error?: string; message?: string };

export async function authenticateAccount(input: unknown): Promise<AuthResult> {
  const parsed = credentialsSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || 'Check your account details.' };
  const headerList = await headers();
  const clientIp = getClientIdentifier(headerList);
  const ipLimit = checkRateLimit('auth:ip', clientIp, 120, 60_000);
  if (!ipLimit.allowed) {
    return { error: `Too many sign-in attempts. Wait ${ipLimit.retryAfterSeconds} seconds and try again.` };
  }

  const client = await getServerAuthClient();
  if (!client) return { error: 'Account service is not configured.' };
  const { email, password, fullName, kind, next } = parsed.data;
  const accountLimit = checkRateLimit('auth:email', `${clientIp}:${email}`, 30, 60_000);
  if (!accountLimit.allowed) {
    return { error: `Too many attempts for this account. Wait ${accountLimit.retryAfterSeconds} seconds and try again.` };
  }

  let signedIn = false;
  let awaitingConfirmation = false;
  try {
    if (kind === 'register') {
      const origin = resolveRequestOrigin(headerList.get('origin'));
      if (!origin) return { error: 'The account confirmation address is not configured.' };
      const { data, error } = await client.auth.signUp({ email, password, options: {
        data: { full_name: fullName },
        emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeReturnPath(next))}`,
      } });
      if (error) return { error: 'Unable to create an account. Check your details or try signing in.' };
      signedIn = Boolean(data.session);
      awaitingConfirmation = !signedIn;
    } else {
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error || !data.user) return { error: 'Unable to sign in. Check your email, password and account confirmation.' };
      signedIn = true;
    }
  } catch { return { error: 'The sign-in service is unavailable. Please try again.' }; }
  if (awaitingConfirmation) redirect('/login?notice=confirm-email');
  if (signedIn) redirect(safeReturnPath(next));
  return { error: 'Unable to establish your account session.' };
}

export async function startGoogleSignIn(nextPath?: unknown): Promise<AuthResult> {
  const headerList = await headers();
  const limit = checkRateLimit('auth:oauth', getClientIdentifier(headerList), 60, 60_000);
  if (!limit.allowed) {
    return { error: `Too many sign-in attempts. Wait ${limit.retryAfterSeconds} seconds and try again.` };
  }
  const [client, googleEnabled] = await Promise.all([getServerAuthClient(), resolveGoogleAuthEnabled()]);
  const origin = resolveRequestOrigin(headerList.get('origin'));
  if (!client || !origin || !googleEnabled) return { error: 'Google sign-in is not configured.' };
  const returnPath = safeReturnPath(nextPath);
  let destination: string | undefined;
  try {
    const { data, error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(returnPath)}` },
    });
    if (error || !data.url) return { error: 'Unable to start Google sign-in. Please try again.' };
    destination = data.url;
  } catch { return { error: 'The sign-in service is unavailable. Please try again.' }; }
  redirect(destination);
}

export async function signOutAccount(): Promise<AuthResult> {
  const client = await getServerAuthClient();
  if (!client) return { error: 'Account service is not configured.' };
  try {
    const { error } = await client.auth.signOut({ scope: 'local' });
    if (error) return { error: 'Unable to sign out. Please try again.' };
  } catch { return { error: 'The sign-in service is unavailable. Please try again.' }; }
  redirect('/login');
}
