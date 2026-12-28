'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Dialog } from '@/components/ui/Dialog';
import type { ConnectionAction,NetworkRelationship } from '@/lib/network';
import { LiveFollowButton } from './LiveFollowButton';
import { useI18n } from '@/lib/i18n';

const labels:Record<ConnectionAction['action'],string>={REQUEST:'Send connection request',ACCEPT:'Accept connection',DECLINE:'Decline connection',CANCEL:'Cancel request',DISCONNECT:'Remove connection',CLEAR:'Dismiss declined request'};
const states={NONE:'Not connected',OUTGOING:'Request sent · awaiting approval',INCOMING:'Incoming connection request',CONNECTED:'Connected',DECLINED:'Previous request declined'};
export function LiveConnectionActions({relationship,name,profilePage=false}:{relationship:NetworkRelationship;name:string;profilePage?:boolean}){
  const { t } = useI18n();
  const router=useRouter();const [refreshing,startRefresh]=useTransition();const [decision,setDecision]=useState<ConnectionAction['action']|null>(null),[pending,setPending]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[stale,setStale]=useState(false);
  async function confirm(){
    if(!decision||pending||refreshing)return;setPending(true);setError('');setStale(false);setMessage('');
    try{
      const response=await fetch('/api/connections',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({targetId:relationship.targetId,action:decision,...(decision==='REQUEST'?{}:{connectionId:relationship.connectionId,expectedStatus:relationship.connectionStatus})})});const result=await response.json();
      if(!response.ok||!result.relationship){setStale(response.status===409);throw new Error(result.error?.message||'Your connection could not be saved.');}
      setDecision(null);setMessage(decision==='REQUEST'?'Connection request sent. The recipient must approve it.':decision==='ACCEPT'?'Connection accepted.':decision==='DECLINE'?'Connection request declined.':decision==='CANCEL'?'Connection request cancelled.':decision==='CLEAR'?'Declined request dismissed.':'Connection removed. Shared fields are private again.');
      if(profilePage&&!result.relationship.profileAvailable)router.push('/connections?mode=CONNECTIONS');else startRefresh(()=>router.refresh());
    }catch(failure){setError(failure instanceof Error?failure.message:'Try again.');}finally{setPending(false);}
  }
  const actions:ConnectionAction['action'][]=relationship.state==='NONE'?(relationship.canRequest?['REQUEST']:[]):relationship.state==='INCOMING'?['ACCEPT','DECLINE']:relationship.state==='OUTGOING'?['CANCEL']:relationship.state==='CONNECTED'?['DISCONNECT']:['CLEAR'];
  const button='min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-50';
  return <div className="space-y-3"><p className="text-sm text-slate-600">{relationship.state==='NONE'?t('connections.card.notConnected'):states[relationship.state]}</p><div className="flex flex-wrap items-start gap-3">{actions.map(action=><button type="button" key={action} onClick={()=>{setError('');setStale(false);setDecision(action);}} disabled={pending||refreshing} className={button}>{action==='REQUEST'?t('connections.card.sendRequest'):labels[action]}</button>)}<LiveFollowButton targetId={relationship.targetId} kind="PERSON" following={relationship.following} available={relationship.profileAvailable}/></div>
    {message&&<p role="status" className="text-sm text-emerald-900">{message}</p>}{error&&!decision&&<p role="alert" className="text-sm text-rose-800">{error}</p>}
    <Dialog open={Boolean(decision)} onClose={()=>{if(!pending)setDecision(null);}} title="Confirm connection change"><div className="space-y-4 p-6"><h2 className="text-xl font-bold">{decision?labels[decision]:'Connection change'}</h2><p className="break-words text-sm text-slate-700">{name}</p><p className="text-sm text-slate-600">{decision==='REQUEST'?'The recipient will see your name, handle and avatar, even if your profile is unlisted. Only their approval creates a mutual connection.':decision==='ACCEPT'?'Accepting shares each person’s connections-only profile fields. Private fields remain private.':decision==='DISCONNECT'?'This ends the mutual connection and removes access to connections-only fields. Following stays separate.':decision==='CLEAR'?'This removes the declined request from your network. Either person can send a new request later.':'This ends the pending request without creating a connection.'}</p><div className="flex flex-wrap gap-3"><button type="button" disabled={pending||refreshing} onClick={confirm} className={button}>{pending?'Saving connection…':'Confirm change'}</button><button type="button" disabled={pending||refreshing} onClick={()=>setDecision(null)} className={button}>Keep current connection</button>{stale&&<button type="button" disabled={pending||refreshing} onClick={()=>{setDecision(null);setError('');startRefresh(()=>router.refresh());}} className={button}>Reload latest network</button>}</div>{error&&<p role="alert" className="text-sm text-rose-800">{error}</p>}</div></Dialog>
  </div>;
}
