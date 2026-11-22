'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Bell } from 'lucide-react';
import { useOrganiceStore } from '@/lib/store';
import { buildActivity, buildNotifications } from '@/lib/notifications';

export function NotificationPanel({ compact = false, onNavigate }: { compact?: boolean; onNavigate?: () => void }) {
  const state = useOrganiceStore();
  const [tab, setTab] = useState<'ALL' | 'ACTIVITY'>('ALL');
  const notifications = buildNotifications(state);
  const activities = buildActivity(state);
  const readIds = state.readNotificationIds[state.activePersona.id] || [];
  const unreadCount = notifications.filter((item) => !readIds.includes(item.id)).length;
  const items = tab === 'ALL' ? notifications : activities;
  return (
    <section aria-label="Notifications and activity" className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      <div className="px-4 py-3 flex flex-wrap gap-2 items-center justify-between border-b border-slate-100">
        <h2 className="text-sm font-semibold text-slate-900">Notifications &amp; activity</h2>
        <button onClick={() => state.markNotificationsRead(notifications.map((item) => item.id))} disabled={!unreadCount}
          className="min-h-11 text-xs font-semibold text-emerald-800 hover:underline disabled:opacity-50 disabled:cursor-default">Mark all as read</button>
      </div>
      <div className="px-4 py-3 flex gap-2 border-b border-slate-100 flex-wrap">
        <button aria-pressed={tab === 'ALL'} onClick={() => setTab('ALL')} className={`min-h-11 px-3 rounded-lg text-sm ${tab === 'ALL' ? 'bg-emerald-950 text-white' : 'bg-slate-100 text-slate-700'}`}>Notifications ({unreadCount})</button>
        <button aria-pressed={tab === 'ACTIVITY'} onClick={() => setTab('ACTIVITY')} className={`min-h-11 px-3 rounded-lg text-sm ${tab === 'ACTIVITY' ? 'bg-emerald-950 text-white' : 'bg-slate-100 text-slate-700'}`}>Your activity ({activities.length})</button>
      </div>
      <div className={`${compact ? 'max-h-80 overflow-y-auto' : ''} divide-y divide-slate-100`}>
        {items.length === 0 && <div className="p-6 space-y-2 text-sm text-slate-600"><Bell className="w-5 h-5 text-slate-400" aria-hidden="true" /><p>{tab === 'ALL' ? 'You’re all caught up.' : 'Your posts and event participation will appear here.'}</p><Link href="/events" className="text-emerald-800 underline" onClick={onNavigate}>Explore events</Link></div>}
        {(compact ? items.slice(0, 5) : items).map((item) => (
          <Link key={item.id} href={item.href} onClick={() => { state.markNotificationsRead([item.id]); onNavigate?.(); }}
            className={`block px-4 py-4 hover:bg-slate-50 ${tab === 'ALL' && !readIds.includes(item.id) ? 'bg-emerald-50/50' : ''}`}>
            <p className="text-sm font-semibold text-slate-900">{item.title}{tab === 'ALL' && !readIds.includes(item.id) && <span className="ml-2 text-xs font-normal text-emerald-800">Unread</span>}</p>
            <p className="text-sm text-slate-600 mt-1 break-words">{item.description}</p>
          </Link>
        ))}
      </div>
      {compact && <Link href="/notifications" onClick={onNavigate} className="block px-4 py-3 text-sm text-emerald-800 font-semibold border-t border-slate-100 hover:underline">View all notifications</Link>}
    </section>
  );
}
