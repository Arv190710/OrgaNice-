'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useI18n } from '@/lib/i18n';

export function LiveFollowButton({targetId,kind,following,available=true}:{targetId:string;kind:'PERSON'|'ORGANIZATION';following:boolean;available?:boolean}) {
  const { t } = useI18n();
  const router=useRouter();const [refreshing,startRefresh]=useTransition();const [pending,setPending]=useState(false),[error,setError]=useState('');
  async function change(){
    if(pending||refreshing)return;setPending(true);setError('');
    try{
      const response=await fetch('/api/follows',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({targetId,kind,following:!following})});const result=await response.json();
      if(!response.ok || typeof result.following!=='boolean')throw new Error(result.error?.message || 'Following could not be saved.');startRefresh(()=>router.refresh());
    }catch(failure){setError(failure instanceof Error?failure.message:'Try again.');}finally{setPending(false);}
  }
  return <div className="space-y-2"><button type="button" aria-pressed={following} disabled={pending || refreshing || (!available && !following)} onClick={change} className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-50">{pending?t('connections.card.savingFollow'):following?kind==='PERSON'?t('connections.card.unfollowPerson'):t('connections.card.unfollowOrg'):kind==='PERSON'?t('connections.card.followPerson'):t('connections.card.followOrg')}</button>{error&&<p role="alert" className="text-sm text-rose-800">{error}</p>}</div>;
}
