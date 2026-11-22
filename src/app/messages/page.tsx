'use client';

import { MediaImage } from '@/components/ui/MediaImage';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useOrganiceStore } from '@/lib/store';
import { areConnected, getDirectThreadKey } from '@/lib/relationships';
import { CheckCircle2, ChevronLeft, Send, MessageSquare } from 'lucide-react';

function MessagesContent() {
  const searchParams = useSearchParams();
  const identity = useOrganiceStore((state) => state.activePersona.id);
  const ready = useOrganiceStore((state) => state._hasHydrated);
  if (!ready) return <p className="p-8 text-sm text-slate-600" role="status">Loading your conversations…</p>;
  return <ConversationWorkspace key={`${identity}:${searchParams.toString()}`} />;
}

function ConversationWorkspace() {
  const searchParams = useSearchParams();
  const { activePersona, personas, connections, directMessages, sendDirectMessage, legacyDirectMessages, markThreadRead } = useOrganiceStore();
  const recipientQuery = searchParams.get('recipient') || searchParams.get('user');
  const target = personas.find((person) => person.id !== activePersona.id && (person.id === recipientQuery || person.organizationId === recipientQuery));
  const [selectedId, setSelectedId] = useState<string | null>(target?.id ?? null);
  const [showConversation, setShowConversation] = useState(Boolean(target));
  const [activeTab, setActiveTab] = useState<'ALL' | 'CONNECTIONS'>('ALL');
  const [inputMsg, setInputMsg] = useState('');
  const messageListRef = useRef<HTMLDivElement>(null);

  const otherPersonas = personas.filter((p) => p.id !== activePersona.id);
  const selectedPersona = otherPersonas.find((p) => p.id === selectedId);
  const thread = selectedPersona
    ? directMessages[getDirectThreadKey(activePersona.id, selectedPersona.id)] || []
    : [];
  const visiblePeople = otherPersonas.filter((p) => activeTab === 'ALL' || areConnected(connections, activePersona.id, p.id));

  useEffect(() => {
    if (selectedId && (showConversation || window.matchMedia('(min-width: 768px)').matches)) markThreadRead(selectedId);
  }, [selectedId, activePersona.id, thread.length, showConversation, markThreadRead]);
  useEffect(() => {
    const list = messageListRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [selectedId, thread.length]);

  const handleSend = (event: React.FormEvent) => {
    event.preventDefault();
    if (!inputMsg.trim() || !selectedPersona) return;
    sendDirectMessage(selectedPersona.id, inputMsg);
    setInputMsg('');
  };
  const formatTime = (createdAt: string) => new Date(createdAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' });

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col gap-3">
      <p className="text-xs text-slate-600" role="note">Demo inbox: conversations are saved in this browser. Live delivery is not connected.</p>
      {legacyDirectMessages && (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
          Earlier demo conversations were archived locally because they lacked participant identities. They remain in the browser backup and are not shown as another person’s messages.
        </p>
      )}
      <div className="h-[calc(100dvh-12rem)] min-h-80 bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs flex">
        <section aria-label="Conversations" className={`${showConversation ? 'hidden md:flex' : 'flex'} w-full md:w-72 lg:w-80 md:shrink-0 border-r border-slate-200 flex-col min-w-0`}>
          <div className="p-4 border-b border-slate-100 flex justify-between items-center gap-3">
            <h1 className="text-lg font-bold text-slate-900">Messages</h1>
            <Link href="/connections" className="text-sm font-semibold text-emerald-800 hover:underline">Find people</Link>
          </div>
          <div className="p-3 flex gap-2 border-b border-slate-100" aria-label="Filter conversations">
            {(['ALL', 'CONNECTIONS'] as const).map((tab) => (
              <button key={tab} aria-pressed={activeTab === tab} onClick={() => setActiveTab(tab)}
                className={`min-h-11 px-3 text-sm font-semibold rounded-lg ${activeTab === tab ? 'bg-emerald-950 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
                {tab === 'ALL' ? 'All people' : 'Connections'}
              </button>
            ))}
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {visiblePeople.length === 0 && <p className="p-5 text-sm text-slate-600">No connections yet. <Link href="/connections" className="text-emerald-800 underline">Find peers to connect with.</Link></p>}
            {visiblePeople.map((person) => {
              const messages = directMessages[getDirectThreadKey(activePersona.id, person.id)] || [];
              const lastMessage = messages[messages.length - 1];
              return (
                <button key={person.id} aria-pressed={selectedId === person.id}
                  onClick={() => { setSelectedId(person.id); setShowConversation(true); setInputMsg(''); }}
                  className={`w-full text-left p-4 flex items-center gap-3 ${selectedId === person.id ? 'bg-emerald-50' : 'hover:bg-slate-50'}`}>
                  { }
                  <MediaImage src={person.avatar} alt="" className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0" />
                  <span className="flex-1 min-w-0">
                    <span className="flex gap-1 items-center font-semibold text-sm text-slate-900"><span className="truncate">{person.name}</span>{person.isInstitutionVerified && <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-label="Verified affiliation" />}</span>
                    <span className="block text-sm text-slate-600 truncate mt-1">{lastMessage?.text || 'Start a conversation'}</span>
                  </span>
                  {lastMessage && <time dateTime={lastMessage.createdAt} className="text-xs text-slate-500 shrink-0">{formatTime(lastMessage.createdAt)}</time>}
                </button>
              );
            })}
          </div>
        </section>
        <section aria-label="Selected conversation" className={`${showConversation ? 'flex' : 'hidden md:flex'} flex-1 min-w-0 flex-col bg-[#fbfdfb]`}>
          {selectedPersona ? (
            <>
              <div className="p-4 border-b border-slate-200 bg-white flex items-center gap-3 min-w-0">
                <button onClick={() => setShowConversation(false)} aria-label="Back to conversations" className="md:hidden min-h-11 min-w-11 flex items-center justify-center rounded-lg hover:bg-slate-100"><ChevronLeft className="w-5 h-5" /></button>
                { }
                <MediaImage src={selectedPersona.avatar} alt="" className="w-10 h-10 rounded-full object-cover border border-slate-200" />
                <Link href={`/profile/${selectedPersona.id}`} className="font-semibold text-sm text-slate-900 hover:underline truncate">{selectedPersona.name}</Link>
              </div>
              <div ref={messageListRef} role="log" aria-label={`Messages with ${selectedPersona.name}`} aria-live="polite" className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                {thread.length === 0 && <p className="text-sm text-slate-600">No messages yet. Introduce yourself or ask about a shared event.</p>}
                {thread.map((message) => {
                  const isMe = message.senderId === activePersona.id;
                  return (
                    <div key={message.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                      <p className={`max-w-[85%] px-4 py-3 rounded-xl text-sm leading-relaxed whitespace-pre-wrap break-words ${isMe ? 'bg-emerald-950 text-white' : 'bg-white border border-slate-200 text-slate-800'}`}><span className="sr-only">{isMe ? 'You' : selectedPersona.name}: </span>{message.text}</p>
                      <time dateTime={message.createdAt} className="text-xs text-slate-500 mt-1">{formatTime(message.createdAt)}</time>
                    </div>
                  );
                })}
              </div>
              <form onSubmit={handleSend} className="p-3 sm:p-4 border-t border-slate-200 bg-white flex items-center gap-2">
                <label htmlFor="direct-message" className="sr-only">Message {selectedPersona.name}</label>
                <input id="direct-message" value={inputMsg} maxLength={4000} onChange={(e) => setInputMsg(e.target.value)} placeholder="Type a message…" autoComplete="off"
                  className="flex-1 min-w-0 rounded-lg border border-slate-300 px-3 py-3 text-sm bg-slate-50 focus:bg-white" />
                <button type="submit" aria-label="Send message" disabled={!inputMsg.trim()} className="min-w-11 min-h-11 rounded-lg bg-emerald-950 hover:bg-emerald-900 text-white flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"><Send className="w-5 h-5" /></button>
              </form>
            </>
          ) : (
            <div className="m-auto text-center p-8 max-w-sm space-y-3">
              <MessageSquare className="w-8 h-8 mx-auto text-emerald-800" aria-hidden="true" />
              <h2 className="text-lg font-semibold">{recipientQuery ? 'Recipient unavailable' : 'Start a conversation'}</h2>
              <p className="text-sm text-slate-600">{recipientQuery ? 'This recipient could not be found. Choose someone from the list or browse Connections.' : 'Choose a person from the list to discuss an event or plan a collaboration.'}</p>
              <Link href="/connections" className="inline-block text-sm font-semibold text-emerald-800 underline">Browse connections</Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default function MessagesPage() {
  return <Suspense fallback={<p className="p-8 text-sm text-slate-600" role="status">Loading messages…</p>}><MessagesContent /></Suspense>;
}
