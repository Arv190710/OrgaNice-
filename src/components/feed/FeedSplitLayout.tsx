'use client';

import { useState, type ReactNode } from 'react';
import { PanelRightClose, PanelRightOpen } from 'lucide-react';
import { useI18n } from '@/lib/i18n';

export function FeedSplitLayout({
  centerTopBar,
  centerBody,
  rightRailBody,
}: {
  centerTopBar: ReactNode;
  centerBody: ReactNode;
  rightRailBody: ReactNode;
}) {
  const { t } = useI18n();
  const [rightOpen, setRightOpen] = useState(true);

  return (
    <div
      className={`mx-auto grid w-full max-w-7xl gap-5 lg:h-full lg:min-h-0 lg:grid-rows-[minmax(0,1fr)] lg:gap-0 ${
        rightOpen ? 'lg:grid-cols-[minmax(0,1fr)_21rem]' : 'lg:grid-cols-[minmax(0,1fr)]'
      }`}
    >
      {/* Center Primary Discovery Column */}
      <section
        aria-label={t('feed.layout.feedAria')}
        className="relative space-y-6 px-4 py-4 sm:px-6 lg:min-h-0 lg:overflow-y-auto lg:py-6"
      >
        {!rightOpen && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setRightOpen(true)}
              aria-expanded={false}
              className="btn-tactile inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#DFE7E0] bg-white px-3.5 text-xs font-semibold text-[#064E3B] shadow-[var(--shadow-card)] hover:border-[#047857] hover:bg-[#EEF5F0]"
            >
              <PanelRightOpen className="size-3.5 text-[#047857]" aria-hidden="true" />
              <span>{t('feed.layout.showSidebar')}</span>
            </button>
          </div>
        )}
        {centerTopBar}
        {centerBody}
      </section>

      {/* Collapsible Desktop Right Sidebar: Strictly 3 Core Sections */}
      {rightOpen && (
        <aside
          aria-label={t('feed.layout.opportunitiesAria')}
          className="scrollbar-none relative space-y-3 border-[#DFE7E0] px-4 pb-6 sm:px-5 lg:min-h-0 lg:overflow-y-auto lg:border-l lg:py-4"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#475B50]">
              {t('feed.layout.overview')}
            </span>
            <button
              type="button"
              onClick={() => setRightOpen(false)}
              aria-expanded={true}
              className="hidden min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#DFE7E0] bg-white px-2.5 text-xs font-semibold text-[#475B50] hover:border-[#047857] hover:bg-[#EEF5F0] hover:text-[#064E3B] lg:inline-flex"
            >
              <PanelRightClose className="size-3.5" aria-hidden="true" />
              <span>{t('feed.layout.hideSidebar')}</span>
            </button>
          </div>
          {rightRailBody}
        </aside>
      )}
    </div>
  );
}
