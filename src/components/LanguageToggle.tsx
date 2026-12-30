'use client';

import { useRouter } from 'next/navigation';
import { useI18n, type Locale } from '@/lib/i18n';

const LOCALES: Locale[] = ['en', 'id'];

export function LanguageToggle({ className = '' }: { className?: string }) {
  const router = useRouter();
  const { locale, setLocale, t } = useI18n();

  return (
    <div
      role="group"
      aria-label={t('common.language')}
      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium ${className}`}
    >
      {LOCALES.map((code, index) => (
        <span key={code} className="inline-flex shrink-0 items-center gap-1">
          {index > 0 && <span aria-hidden="true" className="opacity-40">|</span>}
          <button
            type="button"
            onClick={() => {
              if (code === locale) return;
              setLocale(code);
              router.refresh();
            }}
            aria-pressed={locale === code}
            className={`whitespace-nowrap ${locale === code ? 'font-semibold underline underline-offset-2' : 'opacity-75 hover:opacity-100'}`}
          >
            {code.toUpperCase()}
          </button>
        </span>
      ))}
    </div>
  );
}
