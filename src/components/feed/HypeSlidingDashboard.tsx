'use client';

import {useMemo} from 'react';
import {useOrganiceStore} from '@/lib/store';
import {computeTopHypeItems} from '@/lib/ranking/hype';
import {HypePreview} from './HypePreview';

export function HypeSlidingDashboard({onSelectTag,compact=false}:{onSelectTag?:(tag:string)=>void;compact?:boolean}) {
  const {posts,events,_hasHydrated:ready}=useOrganiceStore();
  const slides=useMemo(()=>computeTopHypeItems(posts,events),[posts,events]);
  return <HypePreview slides={slides} ready={ready} onSelectTag={onSelectTag} compact={compact}/>;
}
