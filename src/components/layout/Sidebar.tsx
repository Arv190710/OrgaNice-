'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useOrganiceStore } from '@/lib/store';
import {
  Compass,
  Users,
  Building2,
  User,
  Calendar,
  HeartHandshake,
  BadgeCheck,
  ShieldAlert,
  Wallet,
  Sparkles,
  Settings,
  LayoutDashboard,
} from 'lucide-react';

function SidebarContent() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentTab = searchParams ? searchParams.get('tab') : null;
  const { activePersona, toggleCopilot } = useOrganiceStore();

  const isTreasurerOrOwner =
    activePersona.role === 'TREASURER' ||
    activePersona.role === 'ORG_OWNER' ||
    activePersona.role === 'INSTITUTION_ADMIN';

  const isPlatformAdmin = activePersona.role === 'PLATFORM_ADMIN';

  // Section 5 Requirement: 4 Primary Navigation Items
  const primaryNav = [
    {
      name: 'Feed',
      href: '/feed',
      icon: Compass,
      description: 'Posts, campaigns, & updates',
    },
    {
      name: 'Organizations',
      href: '/organizations',
      icon: Building2,
      description: 'Directory & leadership',
    },
    {
      name: 'Connections',
      href: '/messages?tab=connections',
      icon: Users,
      description: 'Networking & collaborations',
    },
    {
      name: 'Profile',
      href: `/profile/${activePersona.id}`,
      icon: User,
      description: 'Personal & club identity',
    },
  ];

  // Secondary Navigation Items
  const secondaryNav = [
    {
      name: 'Events & Contests',
      href: '/events',
      icon: Calendar,
    },
    {
      name: 'Fundraising',
      href: '/fundraising',
      icon: HeartHandshake,
    },
    {
      name: 'Verification Center',
      href: '/verification',
      icon: BadgeCheck,
    },
  ];

  return (
    <aside className="w-64 bg-white border-r border-slate-200 flex flex-col sticky top-0 h-screen select-none">
      {/* Brand Logo & Tagline */}
      <div className="p-5 border-b border-slate-100 flex items-center justify-between">
        <Link href="/" className="flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white font-bold text-lg shadow-sm">
            O
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-slate-900 block leading-tight">
              Organice
            </span>
            <span className="text-xs text-slate-500 font-medium">
              Organization & Social Hub
            </span>
          </div>
        </Link>
      </div>

      {/* Main Nav Scrollable Area */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {/* Core 4 Pillars */}
        <div>
          <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Main Platform
          </div>
          <div className="space-y-1">
            {primaryNav.map((item) => {
              const Icon = item.icon;
              const isActive = (() => {
                if (item.name === 'Connections') {
                  return pathname === '/messages' && currentTab === 'connections';
                }
                if (item.name === 'Organizations') {
                  return pathname.startsWith('/organizations') || pathname.startsWith('/org');
                }
                if (item.href.includes('/profile')) {
                  return pathname.startsWith('/profile');
                }
                return pathname === item.href;
              })();

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-900 font-semibold'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Icon
                    className={`w-5 h-5 flex-shrink-0 ${
                      isActive ? 'text-emerald-600' : 'text-slate-400'
                    }`}
                  />
                  <span>{item.name}</span>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Discovery & Tools */}
        <div>
          <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Explore & Community
          </div>
          <div className="space-y-1">
            {secondaryNav.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || pathname.startsWith(item.href);

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`flex items-center space-x-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-slate-100 text-slate-900 font-semibold'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 text-slate-400 flex-shrink-0" />
                  <span>{item.name}</span>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Role-Specific Management Section */}
        <div>
          <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Management & RBAC
          </div>
          <div className="space-y-1">
            {/* Org Dashboard (for Org personas) */}
            {(activePersona.role === 'ORG_OWNER' ||
              activePersona.role === 'ORG_ADMIN' ||
              activePersona.role === 'INSTITUTION_ADMIN') && (
              <Link
                href="/dashboard/org"
                className={`flex items-center space-x-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  pathname === '/dashboard/org'
                    ? 'bg-amber-50 text-amber-900 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <LayoutDashboard className="w-4 h-4 text-amber-600 flex-shrink-0" />
                <span>Club Dashboard</span>
              </Link>
            )}

            {/* Financial Dashboard (Section 9 - strictly for authorized users) */}
            {isTreasurerOrOwner && (
              <Link
                href="/dashboard/finance"
                className={`flex items-center space-x-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  pathname === '/dashboard/finance'
                    ? 'bg-emerald-50 text-emerald-900 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Wallet className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span className="flex-1">Financial Portal</span>
                <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-semibold">
                  Restricted
                </span>
              </Link>
            )}

            {/* Platform Admin Console */}
            {isPlatformAdmin && (
              <Link
                href="/admin"
                className={`flex items-center space-x-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  pathname === '/admin'
                    ? 'bg-rose-50 text-rose-900 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <ShieldAlert className="w-4 h-4 text-rose-600 flex-shrink-0" />
                <span className="flex-1">Admin Console</span>
                <span className="text-[10px] bg-rose-100 text-rose-800 px-1.5 py-0.5 rounded font-semibold">
                  Admin
                </span>
              </Link>
            )}

            <Link
              href="/settings"
              className={`flex items-center space-x-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                pathname === '/settings'
                  ? 'bg-slate-100 text-slate-900 font-semibold'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Settings className="w-4 h-4 text-slate-400 flex-shrink-0" />
              <span>Settings & Privacy</span>
            </Link>
          </div>
        </div>

        {/* Studio & Demo Tools (Isolated Section) */}
        <div className="pt-2 border-t border-slate-100">
          <div className="px-3 pb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
            <span>Studio & Demo Tools</span>
            <span className="bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded text-[9px] font-semibold border border-amber-200">
              Demo
            </span>
          </div>
          <Link
            href="/launch"
            className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              pathname === '/launch'
                ? 'bg-amber-50 text-amber-900 font-semibold'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <div className="flex items-center space-x-3">
              <Sparkles className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <span>Insta Launch Studio</span>
            </div>
            <span className="text-[10px] bg-slate-100 text-slate-600 border border-slate-200 px-1.5 py-0.5 rounded font-medium">
              Preview
            </span>
          </Link>
        </div>
      </div>

      {/* AI Assistant Quick Trigger Banner */}
      <div className="p-3 border-t border-slate-100">
        <button
          onClick={toggleCopilot}
          className="w-full bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200/80 hover:border-emerald-300 p-2.5 rounded-lg flex items-center justify-between text-left group transition-all"
        >
          <div className="flex items-center space-x-2.5">
            <div className="w-7 h-7 rounded-md bg-emerald-600 flex items-center justify-center text-white shadow-sm group-hover:scale-105 transition-transform">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-900">Organice Copilot</p>
              <p className="text-[10px] text-slate-500">AI Assistant & Advice</p>
            </div>
          </div>
          <span className="text-[10px] bg-emerald-100 text-emerald-800 font-medium px-1.5 py-0.5 rounded">
            Ask
          </span>
        </button>
      </div>
    </aside>
  );
}

export const Sidebar: React.FC = () => {
  return (
    <Suspense fallback={<aside className="w-64 bg-white border-r border-slate-200 sticky top-0 h-screen" />}>
      <SidebarContent />
    </Suspense>
  );
};
