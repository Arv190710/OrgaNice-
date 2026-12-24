'use client';

import {useState} from 'react';
import type {ComponentProps} from 'react';
import {CommunityComposer} from '@/components/feed/CommunityComposer';

type FeedComposerToggleProps = ComponentProps<typeof CommunityComposer>;

export function FeedComposerToggle(props:FeedComposerToggleProps) {
  const [expanded,setExpanded]=useState(false);
  const button='min-h-11 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold';

  if(expanded)return <div className="space-y-3">
    <div className="flex justify-end"><button type="button" onClick={()=>setExpanded(false)} className={button}>Tutup</button></div>
    <CommunityComposer {...props}/>
  </div>;

  return <section aria-labelledby="feed-composer-prompt" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
    <h2 id="feed-composer-prompt" className="text-base font-semibold text-slate-900">Share a campus update</h2>
    <button type="button" aria-expanded={expanded} aria-controls="compose" onClick={()=>setExpanded(true)} className={`${button} bg-emerald-950 text-white`}>Publish new post</button>
  </section>;
}
