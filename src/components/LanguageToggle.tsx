'use client';

import { useI18n, type Locale } from '@/lib/i18n';

const LOCALES: Locale[] = ['en', 'id'];

export function LanguageToggle({ className = '' }: { className?: string }) {
  const { locale, setLocale, t } = useI18n();

  return (
    <div
      role="group"
      aria-label={t('common.language')}
      className={`inline-flex items-center gap-1 text-xs font-medium ${className}`}
    >
      {LOCALES.map((code, index) => (
        <span key={code} className="inline-flex items-center gap-1">
          {index > 0 && <span aria-hidden="true" className="opacity-40">|</span>}
          <button
            type="button"
            onClick={() => setLocale(code)}
            aria-pressed={locale === code}
            className={locale === code ? 'font-semibold underline underline-offset-2' : 'opacity-60 hover:opacity-100'}
          >
            {code.toUpperCase()}
          </button>
        </span>
      ))}
    </div>
  );
}
