'use client';

import Link from 'next/link';
import { useI18n } from '@/lib/i18n';

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useI18n();
  return (
    <div className="max-w-lg mx-auto px-6 py-16 space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">{t('systemPages.errorTitle')}</h1>
      <p className="text-sm text-slate-600">{t('systemPages.errorDesc')}</p>
      <div className="flex gap-3 flex-wrap"><button onClick={reset} className="min-h-11 px-4 py-2 rounded-lg bg-emerald-950 text-white hover:bg-emerald-900">{t('systemPages.tryAgain')}</button><Link href="/feed" className="min-h-11 px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-100">{t('systemPages.backToFeed')}</Link></div>
    </div>
  );
}
