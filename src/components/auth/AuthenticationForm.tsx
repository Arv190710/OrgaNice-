'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';
import { safeReturnPath } from '@/lib/auth/config';
import { authenticateAccount, startGoogleSignIn, type AuthResult } from '@/app/auth/actions';

const emptySubscribe = () => () => {};

type AccountPathway = 'committee' | 'org' | 'promoter';

interface PathwayShowcase {
  label: string;
  badgeStyle: string;
  headlineStart: string;
  headlineAccent: string;
  accentColor: string;
  description: string;
  imageSrc: string;
  imageAlt: string;
}

const ACCOUNT_PATHWAYS: Record<AccountPathway, PathwayShowcase> = {
  committee: {
    label: 'General User',
    badgeStyle: 'border-[#A7F3D0]/50 bg-[#064E3B]/90 text-[#ECFDF5]',
    headlineStart: 'Find your crowd and step into',
    headlineAccent: 'real projects.',
    accentColor: 'text-[#6EE7B7]',
    description:
      'Every account starts as a General User to discover active clubs, events, and community discussions across OrgaNice.',
    imageSrc: '/images/landing/mindmap-students.jpg',
    imageAlt:
      '8-bit campus welcome booth where students and community volunteers meet and register together',
  },
  org: {
    label: 'Organization Lead',
    badgeStyle: 'border-[#BAE6FD]/50 bg-[#075985]/90 text-[#F0F9FF]',
    headlineStart: 'Coordinate teams and publish',
    headlineAccent: 'campus events.',
    accentColor: 'text-[#6EE7B7]',
    description:
      'For student organizations, clubs, and nonprofits managing registrations, committees, and transparent recaps.',
    imageSrc: '/images/landing/mindmap-organizer.jpg',
    imageAlt:
      '8-bit split illustration showing an organization coordinator reaching out to a student on campus',
  },
  promoter: {
    label: 'Promoter',
    badgeStyle: 'border-[#FDE68A]/60 bg-[#78350F]/90 text-[#FEF3C7]',
    headlineStart: 'Back student events with',
    headlineAccent: 'mutual consent.',
    accentColor: 'text-[#FCD34D]',
    description:
      'For promoters, sponsors, and media collectives creating promotion organizations and sending collaboration requests to organization leaders.',
    imageSrc: '/images/landing/mindmap-partners.jpg',
    imageAlt:
      '8-bit campus meeting room where an organizer and partner shake hands over an approved agreement',
  },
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
  const hydrated = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [pathway, setPathway] = useState<AccountPathway>('committee');
  const [pending, setPending] = useState(false);
  const [actionResult, setResult] = useState<AuthResult | null>(null);
  const result = actionResult ?? initialResult;
  const activeShowcase = ACCOUNT_PATHWAYS[pathway];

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
    <div className="min-h-screen bg-[#FAFBF8] text-[#0C1712] lg:grid lg:grid-cols-12">
      {/* Left Showcase Column: Properly scaled full-width 8-bit visual with seamless forest fade & overlaid text */}
      <section
        aria-label="Account role overview"
        className="relative order-2 flex flex-col justify-between overflow-hidden bg-[#043927] lg:order-1 lg:col-span-7 lg:min-h-screen"
      >
        <div className="relative z-10 flex items-center justify-between gap-4 px-5 pt-5 sm:px-8 sm:pt-7 lg:px-10 lg:pt-8">
          <Link
            href="/"
            className="inline-flex min-h-11 flex-col justify-center gap-0.5 rounded-xl border border-[rgba(4,57,39,0.16)] bg-[#FAFBF8]/95 px-3.5 py-2 shadow-sm backdrop-blur-sm focus-visible:outline-2 focus-visible:outline-white"
          >
            <Image
              src="/images/landing/organice-wordmark.png"
              alt="OrgaNice"
              width={692}
              height={154}
              priority
              className="h-7 w-auto object-contain object-left"
            />
            <span className="text-[10px] font-medium leading-tight tracking-tight text-[#4B5E54] whitespace-nowrap">
              Collaboration &amp; Organization Platform
            </span>
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-xl border border-[rgba(4,57,39,0.16)] bg-[#FAFBF8]/95 px-3.5 py-1.5 text-xs font-semibold text-[#043927] shadow-sm backdrop-blur-sm hover:bg-white"
          >
            Back to overview
          </Link>
        </div>

        <div className="mt-4 flex flex-1 flex-col justify-center lg:mt-2">
          <div className="relative w-full">
            <Image
              key={activeShowcase.imageSrc}
              src={activeShowcase.imageSrc}
              alt={activeShowcase.imageAlt}
              width={1344}
              height={756}
              priority
              sizes="(max-width: 1024px) 100vw, 58vw"
              className="block h-auto w-full object-contain"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-[#043927] to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#043927] via-[#043927]/80 to-transparent"
            />
          </div>

          <div className="relative z-10 -mt-16 bg-gradient-to-t from-[#043927] via-[#043927]/95 to-transparent px-6 pb-8 pt-6 sm:px-10 sm:pb-10 lg:-mt-20 lg:px-12 lg:pb-10">
            <div className="max-w-xl space-y-2.5">
              <span
                className={`inline-flex items-center rounded-md border px-2.5 py-1 font-mono text-xs font-semibold backdrop-blur-sm ${activeShowcase.badgeStyle}`}
              >
                {activeShowcase.label}
              </span>
              <h2 className="text-balance text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl xl:text-4xl">
                {activeShowcase.headlineStart}{' '}
                <span className={activeShowcase.accentColor}>{activeShowcase.headlineAccent}</span>
              </h2>
              <p className="text-sm leading-relaxed text-[#ECFDF5] sm:text-base">
                {activeShowcase.description}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Right Authentication Column */}
      <div className="order-1 flex flex-col justify-center border-b border-[rgba(4,57,39,0.12)] bg-white px-6 py-10 sm:px-10 lg:order-2 lg:col-span-5 lg:border-b-0 lg:border-l lg:px-12">
        <div className="mx-auto w-full max-w-md space-y-6">
          <div className="flex items-center justify-between lg:hidden">
            <Link
              href="/"
              className="inline-flex min-h-11 flex-col justify-center gap-0.5"
            >
              <Image
                src="/images/landing/organice-wordmark.png"
                alt="OrgaNice"
                width={692}
                height={154}
                priority
                className="h-7 w-auto object-contain object-left"
              />
              <span className="text-[10px] font-medium leading-tight tracking-tight text-[#4B5E54] whitespace-nowrap">
                Collaboration &amp; Organization Platform
              </span>
            </Link>
          </div>

          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-[#0C1712]">
              {registering ? 'Create your account' : 'Sign in to OrgaNice'}
            </h1>
            <p className="text-sm leading-relaxed text-[#4B5E54]">
              One account to join clubs, coordinate events, and confirm partner invitations.
            </p>
          </div>

          <div
            className="grid grid-cols-3 gap-1 rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#EBF0EC] p-1"
            role="group"
            aria-label="Account pathway"
          >
            {(['committee', 'org', 'promoter'] as AccountPathway[]).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={pathway === key}
                onClick={() => setPathway(key)}
                className={`min-h-11 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${
                  pathway === key
                    ? 'bg-white text-[#043927] shadow-sm'
                    : 'text-[#4B5E54] hover:text-[#0C1712]'
                }`}
              >
                {ACCOUNT_PATHWAYS[key].label}
              </button>
            ))}
          </div>

          {pathway === 'org' && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
              Organization access comes from approved memberships; an institutional email does not grant a role automatically. Verification confirms representation, not a financial audit.
            </p>
          )}
          {pathway === 'promoter' && (
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs leading-relaxed text-emerald-950">
              Promoters can create or join a promotion organization and send collaboration proposals to organization leaders from the Promoters workspace.
            </p>
          )}

          {!authConfigured ? (
            <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              Sign-in is temporarily unavailable because the account service is not configured. Please check the server environment settings.
            </div>
          ) : (
            <div className="space-y-4">
              <form onSubmit={submit} className="space-y-4" aria-busy={pending}>
                {registering && (
                  <div>
                    <label htmlFor="auth-name" className="block text-sm font-semibold text-[#0C1712]">
                      Full name
                    </label>
                    <input
                      id="auth-name"
                      name="fullName"
                      required
                      autoComplete="name"
                      minLength={2}
                      maxLength={100}
                      placeholder="Your full name"
                      className="mt-1.5 min-h-11 w-full rounded-xl border border-[rgba(4,57,39,0.2)] bg-[#FAFBF8] px-3.5 py-2.5 text-base text-[#0C1712] placeholder:text-[#4B5E54]/70 focus:border-[#043927] focus:bg-white focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="auth-email" className="block text-sm font-semibold text-[#0C1712]">
                    Email address
                  </label>
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    maxLength={254}
                    placeholder="you@campus.edu"
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-[rgba(4,57,39,0.2)] bg-[#FAFBF8] px-3.5 py-2.5 text-base text-[#0C1712] placeholder:text-[#4B5E54]/70 focus:border-[#043927] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="auth-password" className="block text-sm font-semibold text-[#0C1712]">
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
                    placeholder="Your password"
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-[rgba(4,57,39,0.2)] bg-[#FAFBF8] px-3.5 py-2.5 text-base text-[#0C1712] placeholder:text-[#4B5E54]/70 focus:border-[#043927] focus:bg-white focus:outline-none"
                  />
                  {registering && (
                    <p className="mt-1 text-xs text-[#4B5E54]">Use at least eight characters.</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={pending || !hydrated}
                  className="btn-tactile min-h-11 w-full rounded-xl bg-[#043927] px-4 py-3 text-sm font-semibold text-white hover:bg-[#064E3B] disabled:opacity-50"
                >
                  {pending ? 'Please wait...' : registering ? 'Create account' : 'Sign in'}
                </button>
              </form>

              {(result.error || result.message) && (
                <p
                  role={result.error ? 'alert' : 'status'}
                  aria-live="polite"
                  className={`rounded-lg px-3 py-2 text-sm font-medium ${
                    result.error ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-[#043927]'
                  }`}
                >
                  {result.error || result.message}
                </p>
              )}

              <div className="space-y-3 border-t border-[rgba(4,57,39,0.12)] pt-4">
                {googleAuthEnabled && (
                  <button
                    type="button"
                    onClick={googleSignIn}
                    disabled={pending}
                    className="btn-tactile inline-flex min-h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-[rgba(4,57,39,0.22)] bg-white px-4 py-2.5 text-sm font-semibold text-[#0C1712] hover:bg-[#EBF0EC] disabled:opacity-50"
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 18 18"
                      aria-hidden="true"
                      className="size-[18px] shrink-0"
                    >
                      <path
                        fill="#4285F4"
                        d="M17.64 9.205c0-.639-.057-1.252-.164-1.841H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"
                      />
                      <path
                        fill="#34A853"
                        d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z"
                      />
                      <path
                        fill="#EA4335"
                        d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z"
                      />
                    </svg>
                    <span>Continue with Google</span>
                  </button>
                )}

                <Link
                  href={registering ? '/login' : '/register'}
                  className="btn-tactile inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-[#043927]/30 bg-white px-4 py-2.5 text-sm font-semibold text-[#043927] hover:bg-[#ECFDF5]"
                >
                  {registering ? 'Already have an account? Sign in' : 'Create new account'}
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
