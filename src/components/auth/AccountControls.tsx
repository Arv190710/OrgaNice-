'use client';

import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { signOutAccount } from '@/app/auth/actions';
import { useI18n } from '@/lib/i18n';

export function AccountControls() {
  const { t } = useI18n();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function signOut() {
    setPending(true);
    setError('');
    try {
      const result = await signOutAccount();
      setError(result?.error || '');
    } catch {
      setError(t('auth.accountControls.signOutError'));
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={signOut}
        disabled={pending}
        className="btn-tactile inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-[#DFE7E0] bg-[#0F1F18] px-4 py-2 text-sm font-semibold text-white hover:bg-[#BE123C] hover:border-[#BE123C] disabled:opacity-50"
      >
        <LogOut className="size-4" aria-hidden="true" />
        <span>{pending ? t('auth.accountControls.signingOut') : t('auth.accountControls.signOut')}</span>
      </button>
      {error && <p role="alert" className="text-sm text-[#BE123C]">{error}</p>}
    </div>
  );
}
