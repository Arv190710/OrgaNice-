'use client';
import {useEffect} from 'react';
import {useRouter} from 'next/navigation';
export function CommunityView({id,kind}:{id:string;kind:'POST'|'EVENT'}) {
  const router=useRouter();
  useEffect(()=>{let active=true;void fetch('/api/community/views',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,kind})}).then(response=>{if(response.ok&&active)router.refresh();}).catch(()=>{});return()=>{active=false;};},[id,kind,router]);
  return null;
}
