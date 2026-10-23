'use client';

import React, { useState } from 'react';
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
  const { isCopilotOpen, toggleCopilot, activePersona, events, campaigns, organizations } =
    useOrganiceStore();

  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'm1',
      sender: 'assistant',
      text: `Hello ${activePersona.name}! I am the Organice Platform Copilot. I can recommend competitions, help draft event proposals, explain budget allocations, or answer verification guidelines. What can I help you with today?`,
    },
  ]);
  const [isTyping, setIsTyping] = useState(false);

  const samplePrompts = [
    'Find upcoming hackathons or tech contests',
    'How do we apply for an official Verified Club badge?',
    'Summarize RoboCup budget expenditures',
    'Draft a sponsor inquiry letter for HackFest',
  ];

  const handleSend = (textToSend?: string) => {
    const query = textToSend || input;
    if (!query.trim()) return;

    const userMsg: Message = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: query,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    setTimeout(() => {
      let reply: Message;
      const lower = query.toLowerCase();

      if (lower.includes('hackathon') || lower.includes('contest') || lower.includes('competition')) {
        reply = {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: `I found **Nusantara HackFest 2026** hosted by the verified Tech Innovators Nusantara club. It's a 36-hour in-person hackathon focusing on AI for Sustainable Futures with Rp 75,000,000 in cash prizes. Registration is free and closes on Nov 5th!`,
          actionLink: {
            label: 'View HackFest 2026 Details & Register',
            href: '/events/evt-hackathon-2026',
          },
        };
      } else if (lower.includes('verified') || lower.includes('badge') || lower.includes('letterhead')) {
        reply = {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: `To receive an official Verified Organization Badge, your club must submit an authorized institutional letterhead document signed by a dean, advisor, or official representative in the Verification Center. Verification confirms institutional representation, but is not a platform financial guarantee.`,
          actionLink: {
            label: 'Open Verification Center',
            href: '/verification',
          },
        };
      } else if (lower.includes('budget') || lower.includes('robocup') || lower.includes('financial')) {
        reply = {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: `Here is the current RoboCup Campaign financial summary:
- **Campaign Target**: Rp 25,000,000
- **Total Raised**: Rp 18,750,000 (75% funded)
- **Top Spend**: LiDAR Sensor Kit (Rp 12,000,000, confirmed invoice) and Actuators (Rp 5,200,000).
- **Variance Flag**: Lab CNC milling is currently recorded at Rp 1,550,000 (pending final invoice receipt).`,
          actionLink: {
            label: 'View Public Campaign & Donor Wall',
            href: '/fundraising/camp-robotics-national',
          },
          disclaimer:
            'AI financial summaries explain recorded items for human review and do not constitute independent external audit certification.',
        };
      } else if (lower.includes('sponsor') || lower.includes('pitch') || lower.includes('proposal')) {
        reply = {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: `Here is a drafted sponsorship inquiry:

"Dear Partner, Tech Innovators Nusantara cordially invites you to become an official Innovation Partner for Nusantara HackFest 2026 (Nov 14-15). With 400+ top engineering candidates building real-world AI prototypes, partner tiers include keynote slots, recruitment booth access, and branded challenge tracks. Would you be open to reviewing our 3-page sponsorship deck?"`,
          actionLink: {
            label: 'Send via Messages / Networking',
            href: '/messages',
          },
        };
      } else {
        reply = {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: `I've analyzed your question regarding "${query}". You can explore active events in our discovery directory, manage your organization's verified status, or view transparent campaign ledgers.`,
          actionLink: {
            label: 'Explore Event Directory',
            href: '/events',
          },
        };
      }

      setMessages((prev) => [...prev, reply]);
      setIsTyping(false);
    }, 600);
  };

  if (!isCopilotOpen) return null;

  return (
    <div className="fixed inset-y-0 right-0 w-full sm:w-96 bg-white shadow-2xl border-l border-slate-200 z-50 flex flex-col animate-in slide-in-from-right duration-200">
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
                AI Assistant
              </span>
            </div>
            <p className="text-[10px] text-slate-400">
              Assisting as: {activePersona.roleTitle}
            </p>
          </div>
        </div>
        <button
          onClick={toggleCopilot}
          className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/50">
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

        {isTyping && (
          <div className="flex items-center space-x-2 text-slate-400 text-xs">
            <Bot className="w-4 h-4 text-emerald-600 animate-pulse" />
            <span className="italic">Copilot is analyzing platform data...</span>
          </div>
        )}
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
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about events, budgets, or rules..."
            className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={!input.trim()}
            className="p-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
