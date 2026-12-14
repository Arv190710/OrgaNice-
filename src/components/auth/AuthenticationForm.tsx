'use client';

import Link from 'next/link';
import { useState } from 'react';
import { safeReturnPath } from '@/lib/auth/config';
import { authenticateAccount, startGoogleSignIn, type AuthResult } from '@/app/auth/actions';

type AccountPathway = 'committee' | 'org' | 'promoter';

const ACCOUNT_PATHWAYS: Record<AccountPathway, { label: string }> = {
  committee: { label: 'Member & Committee' },
  org: { label: 'Organization Lead' },
  promoter: { label: 'Promoter & Sponsor' },
};

export function AuthenticationForm({
  registering = false,
  initialResult = {},
  authConfigured = false,
  googleAuthEnabled = false,
}: {
  registering?: boolean;
  initialResult?: AuthResult;
  authConfigured?: boolean;
  googleAuthEnabled?: boolean;
}) {
  const [pathway, setPathway] = useState<AccountPathway>('committee');
  const [pending, setPending] = useState(false);
  const [actionResult, setResult] = useState<AuthResult | null>(null);
  const result = actionResult ?? initialResult;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    setPending(true);
    setResult({});
    const next = safeReturnPath(new URLSearchParams(window.location.search).get('next'));
    try {
      const response = await authenticateAccount({
        kind: registering ? 'register' : 'login',
        email: form.get('email'),
        password: form.get('password'),
        fullName: form.get('fullName') || undefined,
        next,
      });
      if (response) setResult(response);
    } catch {
      setResult({ error: 'The sign-in service is unavailable. Please try again.' });
    } finally {
      setPending(false);
    }
  }

  async function googleSignIn() {
    setPending(true);
    setResult({});
    try {
      const response = await startGoogleSignIn();
      if (response) setResult(response);
    } catch {
      setResult({ error: 'Unable to start Google sign-in. Please try again.' });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F6F1] flex flex-col justify-center py-12 px-4 sm:px-6">
      <div className="mx-auto w-full max-w-lg">
        <div className="text-center mb-6">
          <Link href="/" className="inline-flex min-h-11 items-center gap-2.5 text-2xl font-bold text-[#0C1712]">
            <span className="flex size-10 items-center justify-center rounded-xl bg-[#043927] text-white">O</span>
            OrgaNice
          </Link>
          <h1 className="mt-4 text-2xl font-bold text-[#0C1712]">
            {registering ? 'Create your account' : 'Sign in to OrgaNice'}
          </h1>
          <p className="mt-2 text-sm text-[#4B5E54]">
            One account to manage organizations, confirm partner invitations, or join organizing committees.
          </p>
        </div>

        <div className="rounded-2xl border border-[rgba(4,57,39,0.14)] bg-white px-6 py-8 shadow-card sm:px-8">
          <div className="mb-6 grid grid-cols-3 gap-1 rounded-xl bg-[#EBF0EC] p-1" role="group" aria-label="Account pathway">
            {(['committee', 'org', 'promoter'] as AccountPathway[]).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={pathway === key}
                onClick={() => setPathway(key)}
                className={`min-h-11 rounded-lg px-2 py-1.5 text-xs sm:text-sm font-semibold transition-colors ${
                  pathway === key ? 'bg-white text-[#043927] shadow-sm' : 'text-[#4B5E54] hover:text-[#0C1712]'
                }`}
              >
                {ACCOUNT_PATHWAYS[key].label}
              </button>
            ))}
          </div>

          {pathway === 'org' && (
            <p className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              Organization access comes from approved memberships; an institutional email does not grant a role automatically. Verification confirms representation, not a financial audit.
            </p>
          )}
          {pathway === 'promoter' && (
            <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950">
              Promoters, sponsors, media collectives, and venue partners confirm invitations directly from their organization workspace.
            </p>
          )}

          {!authConfigured ? (
            <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              Sign-in is temporarily unavailable because the account service is not configured. Please check the server environment settings.
            </div>
          ) : (
            <>
              {googleAuthEnabled && (
                <button
                  type="button"
                  onClick={googleSignIn}
                  disabled={pending}
                  className="mb-5 min-h-11 w-full rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
                >
                  Continue with Google
                </button>
              )}
              <form onSubmit={submit} className="space-y-4" aria-busy={pending}>
                {registering && (
                  <div>
                    <label htmlFor="auth-name" className="block text-sm font-semibold text-slate-700">
                      Full name
                    </label>
                    <input
                      id="auth-name"
                      name="fullName"
                      required
                      autoComplete="name"
                      minLength={2}
                      maxLength={100}
                      className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
                    />
                  </div>
                )}
                <div>
                  <label htmlFor="auth-email" className="block text-sm font-semibold text-slate-700">
                    Email address
                  </label>
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    maxLength={254}
                    className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
                  />
                </div>
                <div>
                  <label htmlFor="auth-password" className="block text-sm font-semibold text-slate-700">
                    Password
                  </label>
                  <input
                    id="auth-password"
                    name="password"
                    type="password"
                    required
                    autoComplete={registering ? 'new-password' : 'current-password'}
                    minLength={registering ? 8 : 1}
                    maxLength={256}
                    className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
                  />
                  {registering && <p className="mt-1 text-sm text-slate-500">Use at least eight characters.</p>}
                </div>
                <button
                  type="submit"
                  disabled={pending}
                  className="min-h-11 w-full rounded-xl bg-[#043927] px-4 py-3 text-sm font-semibold text-white hover:bg-[#064E3B] disabled:opacity-50"
                >
                  {pending ? 'Please wait…' : registering ? 'Create account' : 'Sign in'}
                </button>
              </form>
              <p
                role={result.error ? 'alert' : 'status'}
                aria-live="polite"
                className={`mt-4 text-sm ${result.error ? 'text-red-700' : 'text-emerald-800'}`}
              >
                {result.error || result.message}
              </p>
              <p className="mt-6 text-center text-sm">
                <Link href={registering ? '/login' : '/register'} className="font-semibold text-[#043927] hover:underline">
                  {registering ? 'Already have an account? Sign in' : 'Create an account'}
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
