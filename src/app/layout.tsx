'use client';

import React, { useState, Suspense } from 'react';
import './globals.css';
import { PersonaSwitcher } from '@/components/layout/PersonaSwitcher';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { CopilotDrawer } from '@/components/ai/CopilotDrawer';
import { usePathname, useSearchParams } from 'next/navigation';

/**
 * ScopedPersonaSwitcher ensures the demo switcher and RBAC bar only display
 * on isolated launch/preview pages or when explicitly invoked with ?demo=true query param,
 * keeping production routes (/feed, /events, /organizations, etc.) completely clean.
 */
function ScopedPersonaSwitcher() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const isDemoRoute = pathname === '/launch' || pathname === '/preview';
  const isDemoQuery = searchParams ? searchParams.get('demo') === 'true' : false;

  if (!isDemoRoute && !isDemoQuery) {
    return null;
  }

  return <PersonaSwitcher />;
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Check if landing page, auth page, or launch preview where standard app shell is replaced or full-width
  const isLandingPage = pathname === '/';
  const isAuthPage = pathname === '/login' || pathname === '/register';
  const isPreviewPage = pathname === '/launch' || pathname === '/preview';

  return (
    <html lang="en">
      <head>
        <title>Organice — Modern Organization Hub & Social Platform</title>
        <meta
          name="description"
          content="Connect institutions, student organizations, communities, event organizers, and sponsors with transparent fundraising and verified trust."
        />
      </head>
      <body className="min-h-screen bg-slate-50 flex flex-col font-sans">
        {/* Sticky Persona Switcher & RBAC Bar - Scoped to /launch or ?demo=true */}
        <Suspense fallback={null}>
          <ScopedPersonaSwitcher />
        </Suspense>

        {isLandingPage || isAuthPage || isPreviewPage ? (
          <main className="flex-1 flex flex-col">{children}</main>
        ) : (
          <div className="flex-1 flex">
            {/* Desktop Left Sidebar (Section 5 requirement) */}
            <div className="hidden md:flex flex-shrink-0">
              <Sidebar />
            </div>

            {/* Mobile Drawer Overlay */}
            {mobileMenuOpen && (
              <div
                className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-sm md:hidden"
                onClick={() => setMobileMenuOpen(false)}
              >
                <div
                  className="w-64 h-full bg-white"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Sidebar />
                </div>
              </div>
            )}

            {/* Main Application Content Area */}
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
              <Header onMobileMenuToggle={() => setMobileMenuOpen(!mobileMenuOpen)} />
              <main className="flex-1 overflow-y-auto bg-slate-50">
                {children}
              </main>
            </div>
          </div>
        )}

        {/* Global Copilot Drawer */}
        <CopilotDrawer />
      </body>
    </html>
  );
}
