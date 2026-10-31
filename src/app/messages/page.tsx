'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { useOrganiceStore } from '@/lib/store';
import {
  MessageSquare,
  Users,
  Search,
  Send,
  Building2,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  Handshake,
  UserPlus,
  UserCheck,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';

function MessagesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { activePersona, personas, memberships, organizations } = useOrganiceStore();

  const tabQuery = searchParams.get('tab');
  const recipientQuery = searchParams.get('recipient');

  const otherPersonas = personas.filter((p) => p.id !== activePersona.id);
  const initialPersona = recipientQuery
    ? otherPersonas.find((p) => p.id === recipientQuery || p.organizationId === recipientQuery) || otherPersonas[0]
    : otherPersonas[0];

  const [selectedPersona, setSelectedPersona] = useState(initialPersona);
  const [activeTab, setActiveTab] = useState<'CHATS' | 'CONNECTIONS' | 'COLLABORATIONS'>(
    tabQuery === 'connections' ? 'CONNECTIONS' : 'CHATS'
  );

  // Sync tab if URL param changes
  useEffect(() => {
    if (tabQuery === 'connections') {
      setActiveTab('CONNECTIONS');
    } else if (tabQuery === 'collab') {
      setActiveTab('COLLABORATIONS');
    }
  }, [tabQuery]);

  // Sync recipient query if passed
  useEffect(() => {
    if (recipientQuery) {
      const target = otherPersonas.find(
        (p) => p.id === recipientQuery || p.organizationId === recipientQuery
      );
      if (target) {
        setSelectedPersona(target);
        setActiveTab('CHATS');
      }
    }
  }, [recipientQuery, otherPersonas]);

  const [chatLog, setChatLog] = useState<{ [id: string]: string[] }>({
    'user-david': [
      "Hi Sarah! We saw your profile and your interest in our upcoming AI Sustainable Futures hackathon.",
      "Are you looking to join as a hacker or mentor a track?",
    ],
    'user-maya': [
      "Hello Sarah, confirming receipt of your inquiry about the student robotics budget transparency report.",
    ],
    'user-bambang': [
      "Good afternoon Sarah. The Dean's office has reviewed your club's accreditation submission.",
    ],
  });

  const [inputMsg, setInputMsg] = useState('');
  const [connectionStates, setConnectionStates] = useState<{ [id: string]: boolean }>({
    'user-david': true,
    'user-maya': true,
    'user-bambang': false,
    'user-admin': false,
  });

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMsg.trim()) return;

    const current = chatLog[selectedPersona.id] || [];
    setChatLog({
      ...chatLog,
      [selectedPersona.id]: [...current, inputMsg],
    });
    setInputMsg('');
  };

  const toggleConnection = (id: string) => {
    setConnectionStates((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleSelectChat = (persona: typeof otherPersonas[0]) => {
    setSelectedPersona(persona);
    setActiveTab('CHATS');
  };

  const collaborations = [
    {
      id: 'collab-1',
      senderOrg: 'Green Earth Student Action',
      title: 'Co-Host Zero-Waste Tech Hackathon',
      date: '2 days ago',
      status: 'PENDING',
      message: 'We would love to co-host an eco-tech challenge track at your November HackFest!',
    },
    {
      id: 'collab-2',
      senderOrg: 'BEM Universitas Nusantara',
      title: 'Annual Student Festival Booth Allotment',
      date: '1 week ago',
      status: 'ACCEPTED',
      message: 'Official booth allocation confirmed for Tech Innovators club at Nusantara Fest.',
    },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 h-[calc(100vh-5rem)] flex flex-col">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Messages & Connections Hub
          </h1>
          <p className="text-xs text-slate-500">
            Direct communications, campus network connections, and cross-club partnerships
          </p>
        </div>

        {/* Tab switcher */}
        <div className="flex bg-white rounded-xl border border-slate-200 p-1 text-xs self-start sm:self-auto">
          <button
            onClick={() => {
              setActiveTab('CHATS');
              router.replace('/messages');
            }}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
              activeTab === 'CHATS'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Direct Messages
          </button>
          <button
            onClick={() => {
              setActiveTab('CONNECTIONS');
              router.replace('/messages?tab=connections');
            }}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
              activeTab === 'CONNECTIONS'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Connections ({Object.values(connectionStates).filter(Boolean).length})
          </button>
          <button
            onClick={() => {
              setActiveTab('COLLABORATIONS');
              router.replace('/messages?tab=collab');
            }}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
              activeTab === 'COLLABORATIONS'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Club Collaborations ({collaborations.length})
          </button>
        </div>
      </div>

      {activeTab === 'CHATS' && (
        <div className="flex-1 bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-subtle flex min-h-0">
          {/* Left contacts list */}
          <div className="w-80 border-r border-slate-200 flex flex-col">
            <div className="p-3 border-b border-slate-100">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Filter conversations..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:bg-white focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {otherPersonas.map((p) => {
                const isSelected = p.id === selectedPersona.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => setSelectedPersona(p)}
                    className={`w-full text-left p-3 flex items-start space-x-3 transition-colors ${
                      isSelected ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p.avatar}
                      alt={p.name}
                      className="w-9 h-9 rounded-full object-cover border border-slate-200 mt-0.5"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {p.name}
                        </span>
                        <span className="text-[10px] text-slate-400">Active</span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        {p.roleTitle}
                      </p>
                      {p.organizationName && (
                        <p className="text-[10px] text-emerald-700 font-medium truncate mt-0.5">
                          {p.organizationName}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right chat panel */}
          <div className="flex-1 flex flex-col bg-slate-50/40 min-h-0">
            {/* Conversation Header with Privacy Respecting Info */}
            <div className="p-3.5 border-b border-slate-200 bg-white flex items-center justify-between">
              <div className="flex items-center space-x-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={selectedPersona.avatar}
                  alt={selectedPersona.name}
                  className="w-8 h-8 rounded-full object-cover border border-slate-200"
                />
                <div>
                  <h3 className="text-xs font-bold text-slate-900">
                    {selectedPersona.name}
                  </h3>
                  <p className="text-[10px] text-slate-500">
                    {selectedPersona.roleTitle} • {selectedPersona.institutionAffiliation || selectedPersona.organizationName || 'Campus Community'}
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <Link
                  href={`/profile/${selectedPersona.id}`}
                  className="text-[11px] text-emerald-700 hover:text-emerald-800 font-medium px-2.5 py-1 rounded-md hover:bg-emerald-50 transition-colors flex items-center space-x-1"
                >
                  <span>View Profile</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
                <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  Verified Contact
                </span>
              </div>
            </div>

            {/* Messages Thread */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {(chatLog[selectedPersona.id] || []).map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${
                    idx % 2 === 1 ? 'justify-end' : 'justify-start'
                  }`}
                >
                  <div
                    className={`max-w-md p-3 rounded-2xl text-xs leading-relaxed ${
                      idx % 2 === 1
                        ? 'bg-slate-900 text-white rounded-br-none'
                        : 'bg-white border border-slate-200 text-slate-800 rounded-bl-none shadow-subtle'
                    }`}
                  >
                    {msg}
                  </div>
                </div>
              ))}
            </div>

            {/* Input Composer */}
            <div className="p-3 bg-white border-t border-slate-200">
              <form onSubmit={handleSend} className="flex items-center space-x-2">
                <input
                  type="text"
                  value={inputMsg}
                  onChange={(e) => setInputMsg(e.target.value)}
                  placeholder={`Reply to ${selectedPersona.name}...`}
                  className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:bg-white focus:border-emerald-500"
                />
                <button
                  type="submit"
                  className="p-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs transition-colors"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'CONNECTIONS' && (
        <div className="flex-1 overflow-y-auto space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Your Academic & Organization Network
              </h2>
              <p className="text-xs text-slate-500">
                Peers, leadership officers, and faculty advisors in your campus circles
              </p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 self-start sm:self-auto">
              {otherPersonas.length} Available Members
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {otherPersonas.map((persona) => {
              const isConnected = connectionStates[persona.id];
              const personaMemberships = memberships.filter((m) => m.userId === persona.id);
              const mutualOrgNames = personaMemberships
                .map((m) => organizations.find((o) => o.id === m.organizationId)?.name)
                .filter(Boolean);

              return (
                <div
                  key={persona.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-subtle flex flex-col justify-between hover:shadow-card transition-shadow"
                >
                  <div className="flex items-start space-x-3.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={persona.avatar}
                      alt={persona.name}
                      className="w-12 h-12 rounded-full object-cover border border-slate-200 flex-shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center space-x-1.5">
                        <h3 className="text-sm font-bold text-slate-900 truncate">
                          {persona.name}
                        </h3>
                        {persona.isInstitutionVerified && (
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-slate-600 truncate">{persona.roleTitle}</p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {persona.institutionAffiliation || 'Universitas Nusantara'}
                      </p>

                      {mutualOrgNames.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1">
                          {mutualOrgNames.map((orgName, i) => (
                            <span
                              key={i}
                              className="inline-flex items-center text-[10px] font-medium bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded-full border border-emerald-100"
                            >
                              <Building2 className="w-3 h-3 mr-1 text-emerald-600" />
                              {orgName}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <Link
                      href={`/profile/${persona.id}`}
                      className="text-xs text-slate-600 hover:text-slate-900 font-medium"
                    >
                      View Profile
                    </Link>

                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => handleSelectChat(persona)}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition-colors flex items-center space-x-1"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Chat</span>
                      </button>

                      <button
                        onClick={() => toggleConnection(persona.id)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center space-x-1 ${
                          isConnected
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                            : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm'
                        }`}
                      >
                        {isConnected ? (
                          <>
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>Connected</span>
                          </>
                        ) : (
                          <>
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>Connect</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'COLLABORATIONS' && (
        <div className="flex-1 overflow-y-auto space-y-4">
          {collaborations.map((c) => (
            <div
              key={c.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center space-x-2">
                  <Handshake className="w-4 h-4 text-emerald-600" />
                  <span className="text-xs font-bold text-slate-900">{c.title}</span>
                  <span className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.2 rounded font-semibold">
                    {c.senderOrg}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  &ldquo;{c.message}&rdquo;
                </p>
                <span className="text-[10px] text-slate-400 block">{c.date}</span>
              </div>

              <div className="flex items-center space-x-2 self-start sm:self-auto">
                <button
                  onClick={() => alert('Collaboration agreement accepted!')}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors"
                >
                  Accept Partnership
                </button>
                <button className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors">
                  Decline
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function MessagesNetworkingPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-slate-500">Loading messages & connections...</div>}>
      <MessagesContent />
    </Suspense>
  );
}
