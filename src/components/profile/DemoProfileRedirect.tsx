'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useOrganiceStore } from '@/lib/store';

export default function ProfileRedirectPage() {
  const router = useRouter();
  const { activePersona, _hasHydrated } = useOrganiceStore();

  useEffect(() => {
    if (!_hasHydrated) return;
    if (activePersona?.id) {
      router.replace(`/profile/${activePersona.id}`);
    } else {
      router.replace('/login');
    }
  }, [router, activePersona, _hasHydrated]);

  return (
    <div className="min-h-[50vh] flex items-center justify-center text-xs text-slate-500">
      Loading profile...
    </div>
  );
}
