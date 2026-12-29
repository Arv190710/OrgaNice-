'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Menu, X } from 'lucide-react';
import { LanguageToggle } from '@/components/LanguageToggle';
import { useI18n } from '@/lib/i18n';

const NAV_LINKS = [
  { labelKey: 'landing.header.topics', href: '#topics' },
  { labelKey: 'landing.header.howItWorks', href: '#how-it-works' },
] as const;

export function LandingHeader() {
  const { t } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        toggleRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-30 border-b border-[rgba(4,57,39,0.14)] bg-[#FAFBF8]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="inline-flex min-h-11 flex-col justify-center gap-0.5 rounded-lg pr-2 focus-visible:outline-2 focus-visible:outline-[#043927]"
        >
          <Image
            src="/images/landing/organice-wordmark.png"
            alt="OrgaNice"
            width={692}
            height={154}
            priority
            className="h-8 w-auto object-contain object-left"
          />
          <span className="hidden text-[10px] font-medium leading-tight tracking-tight text-[#4B5E54] whitespace-nowrap sm:block">
            {t('auth.form.tagline')}
          </span>
        </Link>

        <nav aria-label="Landing navigation" className="hidden flex-1 items-center justify-center gap-2 lg:flex">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="inline-flex min-h-11 items-center whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium text-[#0C1712] transition-colors hover:bg-[#EBF0EC] hover:text-[#043927]"
            >
              {t(item.labelKey)}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          <LanguageToggle className="mr-1 shrink-0 text-[#0C1712]" />
          <Link
            href="/login"
            className="btn-tactile inline-flex min-h-11 items-center whitespace-nowrap rounded-lg border border-[rgba(4,57,39,0.24)] bg-white px-4 py-2 text-sm font-semibold text-[#043927] hover:bg-[#EBF0EC]"
          >
            {t('auth.form.signIn')}
          </Link>
          <Link
            href="/register"
            className="btn-tactile inline-flex min-h-11 items-center whitespace-nowrap rounded-lg bg-[#043927] px-4 py-2 text-sm font-semibold text-white hover:bg-[#064E3B]"
          >
            {t('landing.header.joinNow')}
          </Link>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <LanguageToggle className="shrink-0 text-[#0C1712]" />
          <Link
            href="/login"
            className="btn-tactile inline-flex min-h-11 items-center whitespace-nowrap rounded-lg bg-[#043927] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#064E3B]"
          >
            {t('auth.form.signIn')}
          </Link>
          <button
            ref={toggleRef}
            type="button"
            aria-expanded={menuOpen}
            aria-controls="landing-mobile-menu"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[rgba(4,57,39,0.24)] bg-white px-3 py-2 text-sm font-semibold text-[#0C1712] hover:bg-[#EBF0EC]"
          >
            {menuOpen ? (
              <X className="size-4 shrink-0" aria-hidden="true" />
            ) : (
              <Menu className="size-4 shrink-0" aria-hidden="true" />
            )}
            <span>{menuOpen ? t('common.close') : t('landing.header.menu')}</span>
          </button>
        </div>
      </div>

      {menuOpen && (
        <div
          id="landing-mobile-menu"
          className="border-t border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] px-4 py-4 lg:hidden"
        >
          <nav aria-label="Mobile landing navigation" className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-base font-medium text-[#0C1712] hover:bg-[#EBF0EC]"
              >
                {t(item.labelKey)}
              </Link>
            ))}
          </nav>
          <div className="mt-3 flex flex-col gap-2 border-t border-[rgba(4,57,39,0.12)] pt-3">
            <Link
              href="/login"
              onClick={() => setMenuOpen(false)}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[rgba(4,57,39,0.24)] bg-white px-4 py-2 text-sm font-semibold text-[#043927]"
            >
              {t('auth.form.signIn')}
            </Link>
            <Link
              href="/register"
              onClick={() => setMenuOpen(false)}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#043927] px-4 py-2 text-sm font-semibold text-white"
            >
              {t('landing.header.createAccount')}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
