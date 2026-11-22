'use client';

import { useState } from 'react';
import { signOutAccount } from '@/app/auth/actions';

export function AccountControls() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function signOut() {
    setPending(true);
    setError('');
    try {
      const result = await signOutAccount();
      setError(result?.error || '');
    } catch { setError('Unable to sign out. Please try again.'); }
    finally { setPending(false); }
  }
  return <div className="space-y-3">
    <button type="button" onClick={signOut} disabled={pending} className="min-h-11 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{pending ? 'Signing out…' : 'Sign out'}</button>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
  </div>;
}
