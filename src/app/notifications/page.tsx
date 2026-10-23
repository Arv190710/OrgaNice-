'use client';

import React from 'react';
import Link from 'next/link';
import { useOrganiceStore } from '@/lib/store';
import {
  Bell,
  CheckCircle2,
  Calendar,
  HeartHandshake,
  ShieldCheck,
  MessageCircle,
  Award,
  ArrowRight,
} from 'lucide-react';

export default function NotificationsPage() {
  const { activePersona } = useOrganiceStore();

  const notifications = [
    {
      id: 'notif-1',
      title: 'Registration Confirmed: Nusantara HackFest 2026',
      description: 'Your team registration is verified. Check-in starts at 08:00 WIB on Nov 14th.',
      date: '1 hour ago',
      icon: Calendar,
      type: 'EVENT',
      link: '/events/evt-hackathon-2026',
      read: false,
    },
    {
      id: 'notif-2',
      title: 'Donation Receipt Generated (Ref: QRIS-89218)',
      description: 'Your contribution of Rp 150,000 to the RoboCup campaign was confirmed by the treasurer.',
      date: '2 days ago',
      icon: HeartHandshake,
      type: 'FINANCE',
      link: '/fundraising/camp-robotics-national',
      read: true,
    },
    {
      id: 'notif-3',
      title: 'Leave a Verified Participant Review',
      description: 'How was your experience at Nusantara HackFest 2025? Rate transparency and organization.',
      date: '1 week ago',
      icon: Award,
      type: 'REVIEW',
      link: '/events/evt-hackathon-2026',
      read: true,
    },
    {
      id: 'notif-4',
      title: 'Institutional Badge Status: Verified',
      description: 'Tech Innovators Nusantara official letterhead was approved by platform moderation.',
      date: '2 weeks ago',
      icon: ShieldCheck,
      type: 'VERIFICATION',
      link: '/verification',
      read: true,
    },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Notifications Center
          </h1>
          <p className="text-xs text-slate-500">
            Recent updates, registration confirmations, and verification alerts
          </p>
        </div>

        <button
          onClick={() => alert('All notifications marked as read')}
          className="text-xs text-emerald-700 font-semibold hover:underline"
        >
          Mark all as read
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-subtle divide-y divide-slate-100">
        {notifications.map((n) => {
          const Icon = n.icon;
          return (
            <div
              key={n.id}
              className={`p-4 flex items-start space-x-3.5 transition-colors ${
                !n.read ? 'bg-emerald-50/40' : 'hover:bg-slate-50'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 ${
                  n.type === 'EVENT'
                    ? 'bg-blue-100 text-blue-700'
                    : n.type === 'FINANCE'
                    ? 'bg-amber-100 text-amber-700'
                    : n.type === 'VERIFICATION'
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-purple-100 text-purple-700'
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-900 truncate">
                    {n.title}
                  </p>
                  <span className="text-[10px] text-slate-400">{n.date}</span>
                </div>
                <p className="text-xs text-slate-600 mt-0.5">{n.description}</p>
                <Link
                  href={n.link}
                  className="inline-flex items-center space-x-1 text-[11px] font-semibold text-emerald-700 hover:underline mt-2"
                >
                  <span>View Details</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
