'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Dialog } from '@/components/ui/Dialog';
import type { ConnectionAction,NetworkRelationship } from '@/lib/network';
import { LiveFollowButton } from './LiveFollowButton';
import { useI18n } from '@/lib/i18n';

const actionKeys:Record<ConnectionAction['action'],string>={REQUEST:'connections.card.sendRequest',ACCEPT:'connections.actionAccept',DECLINE:'connections.actionDecline',CANCEL:'connections.actionCancel',DISCONNECT:'connections.actionDisconnect',CLEAR:'connections.actionClear'};
const stateKeys={NONE:'connections.card.notConnected',OUTGOING:'connections.stateOutgoing',INCOMING:'connections.stateIncoming',CONNECTED:'connections.stateConnected',DECLINED:'connections.stateDeclined'};
export function LiveConnectionActions({relationship,name,profilePage=false}:{relationship:NetworkRelationship;name:string;profilePage?:boolean}){
  const { t } = useI18n();
  const router=useRouter();const [refreshing,startRefresh]=useTransition();const [decision,setDecision]=useState<ConnectionAction['action']|null>(null),[pending,setPending]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[stale,setStale]=useState(false);
  async function confirm(){
    if(!decision||pending||refreshing)return;setPending(true);setError('');setStale(false);setMessage('');
    try{
      const response=await fetch('/api/connections',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({targetId:relationship.targetId,action:decision,...(decision==='REQUEST'?{}:{connectionId:relationship.connectionId,expectedStatus:relationship.connectionStatus})})});const result=await response.json();
      if(!response.ok||!result.relationship){setStale(response.status===409);throw new Error(result.error?.message||t('common.error'));}
      setDecision(null);setMessage(decision==='REQUEST'?t('connections.msgRequest'):decision==='ACCEPT'?t('connections.msgAccept'):decision==='DECLINE'?t('connections.msgDecline'):decision==='CANCEL'?t('connections.msgCancel'):decision==='CLEAR'?t('connections.msgClear'):t('connections.msgDisconnect'));
      if(profilePage&&!result.relationship.profileAvailable)router.push('/connections?mode=CONNECTIONS');else startRefresh(()=>router.refresh());
    }catch(failure){setError(failure instanceof Error?failure.message:t('common.retry'));}finally{setPending(false);}
  }
  const actions:ConnectionAction['action'][]=relationship.state==='NONE'?(relationship.canRequest?['REQUEST']:[]):relationship.state==='INCOMING'?['ACCEPT','DECLINE']:relationship.state==='OUTGOING'?['CANCEL']:relationship.state==='CONNECTED'?['DISCONNECT']:['CLEAR'];
  const button='min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-50';
  return <div className="space-y-3"><p className="text-sm text-slate-600">{t(stateKeys[relationship.state])}</p><div className="flex flex-wrap items-start gap-3">{actions.map(action=><button type="button" key={action} onClick={()=>{setError('');setStale(false);setDecision(action);}} disabled={pending||refreshing} className={button}>{t(actionKeys[action])}</button>)}<LiveFollowButton targetId={relationship.targetId} kind="PERSON" following={relationship.following} available={relationship.profileAvailable}/></div>
    {message&&<p role="status" className="text-sm text-emerald-900">{message}</p>}{error&&!decision&&<p role="alert" className="text-sm text-rose-800">{error}</p>}
    <Dialog open={Boolean(decision)} onClose={()=>{if(!pending)setDecision(null);}} title={t('connections.dialogTitle')}><div className="space-y-4 p-6"><h2 className="text-xl font-bold">{decision?t(actionKeys[decision]):t('connections.dialogTitle')}</h2><p className="break-words text-sm text-slate-700">{name}</p><p className="text-sm text-slate-600">{decision==='REQUEST'?t('connections.descRequest'):decision==='ACCEPT'?t('connections.descAccept'):decision==='DISCONNECT'?t('connections.descDisconnect'):decision==='CLEAR'?t('connections.descClear'):t('connections.descCancel')}</p><div className="flex flex-wrap gap-3"><button type="button" disabled={pending||refreshing} onClick={confirm} className={button}>{pending?t('connections.savingConn'):t('connections.confirmChange')}</button><button type="button" disabled={pending||refreshing} onClick={()=>setDecision(null)} className={button}>{t('connections.keepConnection')}</button>{stale&&<button type="button" disabled={pending||refreshing} onClick={()=>{setDecision(null);setError('');startRefresh(()=>router.refresh());}} className={button}>{t('connections.reloadNetwork')}</button>}</div>{error&&<p role="alert" className="text-sm text-rose-800">{error}</p>}</div></Dialog>
  </div>;
}
