'use client';

import React from 'react';
import Link from 'next/link';
import { useOrganiceStore } from '@/lib/store';
import {
  ShieldCheck,
  Building2,
  Calendar,
  Wallet,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Users,
  Compass,
  Star,
  ExternalLink,
} from 'lucide-react';

export default function LandingPage() {
  const { organizations, events, campaigns } = useOrganiceStore();

  const featuredOrgs = organizations.slice(0, 3);
  const featuredEvents = events.slice(0, 3);
  const featuredCampaign = campaigns[0];

  return (
    <div className="bg-slate-50 text-slate-900 min-h-screen flex flex-col">
      {/* Top Navigation */}
      <nav className="border-b border-slate-200 bg-white/90 backdrop-blur-md sticky top-0 z-40 px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center text-white font-bold text-xl shadow-sm">
            O
          </div>
          <div>
            <span className="text-xl font-bold tracking-tight text-slate-900 block leading-tight">
              Organice
            </span>
            <span className="text-xs text-slate-500 font-medium tracking-wide">
              ORGANIZATION HUB & SOCIAL PLATFORM
            </span>
          </div>
        </div>

        <div className="hidden md:flex items-center space-x-6 text-xs font-semibold text-slate-600">
          <Link href="/feed" className="hover:text-emerald-600 transition-colors">
            Social Feed
          </Link>
          <Link href="/events" className="hover:text-emerald-600 transition-colors">
            Competitions & Events
          </Link>
          <Link href="/organizations" className="hover:text-emerald-600 transition-colors">
            Organizations
          </Link>
          <Link href="/verification" className="hover:text-emerald-600 transition-colors">
            Verification System
          </Link>
          <Link
            href="/launch"
            className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors"
          >
            <Sparkles className="w-3 h-3 text-emerald-600" />
            <span>Insta Launch Preview</span>
          </Link>
        </div>

        <div className="flex items-center space-x-3">
          <Link
            href="/login"
            className="text-xs font-semibold text-slate-700 hover:text-slate-900 px-3 py-1.5 rounded-lg hover:bg-slate-100 transition-colors"
          >
            Sign In
          </Link>
          <Link
            href="/feed"
            className="text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 px-4 py-2 rounded-lg shadow-sm transition-all"
          >
            Enter Platform &rarr;
          </Link>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative px-6 py-20 lg:py-28 max-w-6xl mx-auto text-center">
        <div className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold mb-6">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>Institutional Trust & Transparent Student Governance</span>
        </div>

        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 max-w-4xl mx-auto leading-tight">
          Where Student Ambition Meets{' '}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 to-teal-700">
            Institutional Trust.
          </span>
        </h1>

        <p className="mt-6 text-base sm:text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
          The all-in-one ecosystem uniting universities, student councils, clubs,
          and sponsors. Discover hackathons, collaborate across campuses, and back
          meaningful initiatives with 100% transparent financial ledgers.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/feed"
            className="w-full sm:w-auto px-6 py-3 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl shadow-md transition-all flex items-center justify-center space-x-2"
          >
            <Compass className="w-4 h-4 text-emerald-400" />
            <span>Launch Live Feed</span>
          </Link>
          <Link
            href="/login?tab=org"
            className="w-full sm:w-auto px-6 py-3 text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-xl shadow-sm transition-all flex items-center justify-center space-x-2"
          >
            <Building2 className="w-4 h-4 text-slate-500" />
            <span>Register an Organization</span>
          </Link>
        </div>

        {/* Platform Architecture & Trust Metrics Ribbon */}
        <div className="mt-14 pt-8 border-t border-slate-200 grid grid-cols-2 md:grid-cols-4 gap-6 text-left">
          <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-subtle">
            <p className="text-2xl font-bold text-slate-900">Dual-Track</p>
            <p className="text-xs font-medium text-slate-500 mt-0.5">
              Gateway & Bank Reconciliation
            </p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-subtle">
            <p className="text-2xl font-bold text-slate-900">Vetted</p>
            <p className="text-xs font-medium text-slate-500 mt-0.5">
              Dean & Advisor Letterheads
            </p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-subtle">
            <p className="text-2xl font-bold text-slate-900">Rp 75M+</p>
            <p className="text-xs font-medium text-slate-500 mt-0.5">
              Active Hackathon Prize Pools
            </p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-subtle">
            <p className="text-2xl font-bold text-slate-900">8-Tier</p>
            <p className="text-xs font-medium text-slate-500 mt-0.5">
              Granular Role-Based Permissions
            </p>
          </div>
        </div>
      </section>

      {/* 4 Core Pillars Overview */}
      <section className="bg-white py-16 border-y border-slate-200">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center max-w-xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Built on 4 Foundation Pillars
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-2">
              Replacing fragmented WhatsApp groups, untracked bank transfers, and
              unverified posters with an institutional-grade platform.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-slate-300 transition-all">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-700 mb-4">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Verified Badges</h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Organizations must upload official letterheads with dean or advisor
                endorsements before receiving our trust badge.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-slate-300 transition-all">
              <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center text-blue-700 mb-4">
                <Calendar className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Event & Contest Hub</h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Discover collegiate hackathons, olympiads, and festivals with live
                countdown timers and verified participant reviews.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-slate-300 transition-all">
              <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center text-amber-700 mb-4">
                <Wallet className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Transparent Ledgers</h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Itemized project budgets, dual-method donations (manual QRIS +
                gateways), and receipts published for community trust.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-slate-300 transition-all">
              <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center text-purple-700 mb-4">
                <Sparkles className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">AI Copilot</h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Draft event proposals, generate itemized budgets, and summarize
                participant feedback without hallucinating financial figures.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Events Section */}
      <section className="py-16 max-w-6xl mx-auto px-6 w-full">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">
              Featured Competitions & Activities
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Top events actively accepting registrations from verified student organizations
            </p>
          </div>
          <Link
            href="/events"
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center space-x-1"
          >
            <span>Browse All ({events.length})</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {featuredEvents.map((evt) => (
            <div
              key={evt.id}
              className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-subtle hover:shadow-card transition-shadow flex flex-col"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={evt.posterUrl}
                alt={evt.title}
                className="w-full h-40 object-cover"
              />
              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-[11px] mb-2">
                    <span className="font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200/80">
                      {evt.category}
                    </span>
                    <span className="font-medium text-slate-500">
                      {evt.fee === 0 ? 'FREE ENTRY' : `Rp ${evt.fee.toLocaleString()}`}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 line-clamp-2">
                    {evt.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                    {evt.description}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-500">{evt.date}</span>
                  <Link
                    href={`/events/${evt.id}`}
                    className="font-semibold text-emerald-700 hover:text-emerald-800"
                  >
                    View Details &rarr;
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-200 bg-white py-8 px-6">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between text-xs text-slate-500 gap-4">
          <div className="flex items-center space-x-2">
            <span className="font-bold text-slate-900">Organice</span>
            <span>&copy; 2026. Built with Antigravity Architecture.</span>
          </div>
          <div className="flex items-center space-x-6">
            <Link href="/feed" className="hover:text-slate-900">
              Live Feed
            </Link>
            <Link href="/verification" className="hover:text-slate-900">
              Verification Policy
            </Link>
            <Link href="/dashboard/finance" className="hover:text-slate-900">
              Financial Transparency
            </Link>
            <Link href="/admin" className="hover:text-slate-900">
              System Admin
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
