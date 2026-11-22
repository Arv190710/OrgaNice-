'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useOrganiceStore } from '@/lib/store';
import {
  Sparkles,
  X,
  Send,
  Bot,
  User,
  ArrowRight,
  ShieldCheck,
  FileText,
  Building2,
  Calendar,
  AlertCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useCurrentTime } from '@/components/layout/Clock';

interface Message {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  actionLink?: {
    label: string;
    href: string;
  };
  disclaimer?: string;
}

export const CopilotDrawer: React.FC = () => {
  const identity = useOrganiceStore((state) => `${state.activePersona.id}:${state.activePersona.name}`);
  return <DemoGuide key={identity} />;
};

function DemoGuide() {
  const now = useCurrentTime();
  const { isCopilotOpen, toggleCopilot, activePersona, events, campaigns, organizations } =
    useOrganiceStore();

  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'm1',
      sender: 'assistant',
      text: `Hello ${activePersona.name}. This is a local demo guide with event links and editable proposal templates. It is not connected to an AI service and does not audit financial records.`,
    },
  ]);
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!isCopilotOpen || !dialogRef.current) return;
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = 'hidden';
    return () => { dialog.close(); document.body.style.overflow = previousOverflow; previousFocus?.focus(); };
  }, [isCopilotOpen]);

  const samplePrompts = [
    'Find upcoming hackathons or tech contests',
    'How do we apply for an official Verified Club badge?',
    'Summarize RoboCup budget expenditures',
    'Draft a sponsor inquiry letter for HackFest',
  ];

  const handleSend = (textToSend?: string) => {
    const query = textToSend || input;
    if (!query.trim()) return;
    const replyId = `a-${crypto.randomUUID()}`;

    const userMsg: Message = {
      id: `u-${crypto.randomUUID()}`,
      sender: 'user',
      text: query,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
      let reply: Message;
      const lower = query.toLowerCase();

      if (lower.includes('hackathon') || lower.includes('contest') || lower.includes('competition')) {
        const event = events.filter((item) => Date.parse(item.date) >= now).sort((a, b) => Date.parse(a.date) - Date.parse(b.date))[0];
        reply = {
          id: replyId,
          sender: 'assistant',
          text: event ? `Upcoming in the demo directory: ${event.title}, organized by ${event.organizerName}, on ${event.date}. Check the event page for its fee, deadline and availability.` : 'No upcoming events are listed. Browse event history or check back when an organizer publishes an event.',
          actionLink: {
            label: event ? 'View event details' : 'Browse events',
            href: event ? `/events/${event.id}` : '/events',
          },
        };
      } else if (lower.includes('verified') || lower.includes('badge') || lower.includes('letterhead')) {
        reply = {
          id: replyId,
          sender: 'assistant',
          text: `To receive an official Verified Organization Badge, your club must submit an authorized institutional letterhead document signed by a dean, advisor, or official representative in the Verification Center. Verification confirms institutional representation, but is not a platform financial guarantee.`,
          actionLink: {
            label: 'Open Verification Center',
            href: '/verification',
          },
        };
      } else if (lower.includes('budget') || lower.includes('robocup') || lower.includes('financial')) {
        const campaign = campaigns[0];
        reply = {
          id: replyId,
          sender: 'assistant',
          text: campaign ? `Sample campaign: ${campaign.title}. Target: Rp ${campaign.targetAmount.toLocaleString('id-ID')}. Recorded budget spending: Rp ${campaign.budgetItems.reduce((sum, item) => sum + item.spentAmount, 0).toLocaleString('id-ID')}. These are local sample records; no receipts or transactions have been independently verified by this guide.` : 'No campaign budget is available. The fundraising directory will show public campaign details when provided.',
          actionLink: {
            label: 'View Public Campaign & Donor Wall',
            href: campaign ? `/fundraising/${campaign.id}` : '/fundraising',
          },
          disclaimer:
            'AI financial summaries explain recorded items for human review and do not constitute independent external audit certification.',
        };
      } else if (lower.includes('sponsor') || lower.includes('pitch') || lower.includes('proposal')) {
        reply = {
          id: replyId,
          sender: 'assistant',
          text: `Here is a drafted sponsorship inquiry:

"Dear Partner, our student organization is planning a campus event and would like to discuss a possible partnership. May we send you an event brief, proposed budget and the support our community needs?"\n\nEdit this template with your event’s actual name, dates and agreed partnership details before sending.`,
          actionLink: {
            label: 'Send via Messages / Networking',
            href: '/messages',
          },
        };
      } else {
        reply = {
          id: replyId,
          sender: 'assistant',
          text: `This local guide does not generate answers to open-ended questions. For "${query}", start with the event directory or an organization's public profile.`,
          actionLink: {
            label: 'Explore Event Directory',
            href: '/events',
          },
        };
      }

      setMessages((prev) => [...prev, reply]);
  };

  if (!isCopilotOpen) return null;

  return (
    <dialog ref={dialogRef} aria-label="OrgaNice demo guide" onCancel={(event) => { event.preventDefault(); toggleCopilot(); }} className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none max-w-full w-full sm:w-96 p-0 bg-white shadow-2xl border-0 border-l border-slate-200 backdrop:bg-slate-900/40">
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-900 text-white">
        <div className="flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center space-x-1.5">
              <span className="font-semibold text-sm">Organice Copilot</span>
              <span className="text-[10px] bg-emerald-500/30 text-emerald-300 px-1.5 py-0.2 rounded font-medium">
                Local demo guide
              </span>
            </div>
            <p className="text-[10px] text-slate-400">
              Assisting as: {activePersona.roleTitle}
            </p>
          </div>
        </div>
        <button
          onClick={toggleCopilot}
          aria-label="Close demo guide"
          className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/50" role="log" aria-label="Demo guide conversation" aria-live="polite">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${
              m.sender === 'user' ? 'items-end' : 'items-start'
            }`}
          >
            <div className="flex items-start space-x-2 max-w-[90%]">
              {m.sender === 'assistant' && (
                <div className="w-6 h-6 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-700 flex-shrink-0 mt-1">
                  <Bot className="w-3.5 h-3.5" />
                </div>
              )}
              <div
                className={`p-3 rounded-xl text-xs leading-relaxed ${
                  m.sender === 'user'
                    ? 'bg-slate-900 text-white rounded-br-none'
                    : 'bg-white border border-slate-200 text-slate-800 rounded-bl-none shadow-subtle'
                }`}
              >
                <div className="whitespace-pre-line">{m.text}</div>

                {m.actionLink && (
                  <div className="mt-2.5 pt-2 border-t border-slate-100">
                    <Link
                      href={m.actionLink.href}
                      onClick={toggleCopilot}
                      className="inline-flex items-center space-x-1.5 font-semibold text-emerald-700 hover:text-emerald-800 hover:underline"
                    >
                      <span>{m.actionLink.label}</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                )}

                {m.disclaimer && (
                  <div className="mt-2 text-[10px] text-slate-400 italic flex items-center space-x-1">
                    <AlertCircle className="w-3 h-3 flex-shrink-0" />
                    <span>{m.disclaimer}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}

      </div>

      {/* Prompt Suggestions */}
      <div className="p-3 border-t border-slate-100 bg-white">
        <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
          Suggested Prompts
        </p>
        <div className="flex flex-wrap gap-1.5">
          {samplePrompts.map((p, idx) => (
            <button
              key={idx}
              onClick={() => handleSend(p)}
              className="text-[11px] bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 text-slate-700 px-2.5 py-1 rounded-full border border-slate-200/80 transition-colors text-left"
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Input Composer */}
      <div className="p-3 border-t border-slate-200 bg-white">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-center space-x-2"
        >
          <input
            type="text"
            aria-label="Ask the local demo guide"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about events, budgets, or rules..."
            className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-emerald-500"
          />
          <button
            type="submit"
            aria-label="Send guide question"
            disabled={!input.trim()}
            className="p-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
    </dialog>
  );
}
