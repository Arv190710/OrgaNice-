'use client';

import { useState, type ReactNode } from 'react';
import { useI18n } from '@/lib/i18n';

type TabKey = 'ALL' | 'ABOUT' | 'EVENTS' | 'MEMBERS' | 'POSTS';

export function OrganizationTabsBar({
  eventsCount,
  membersCount,
  postsCount,
  isPromotionOrg = false,
  activeTab,
  onSelect,
}: {
  eventsCount: number;
  membersCount: number;
  postsCount: number;
  isPromotionOrg?: boolean;
  activeTab: TabKey;
  onSelect: (tab: TabKey) => void;
}) {
  const { t } = useI18n();
  const tabs: Array<{ key: TabKey; label: string }> = [
    { key: 'ALL', label: t('orgsFlow.tabsOverview') },
    { key: 'ABOUT', label: t('orgsFlow.tabsAbout') },
    {
      key: 'EVENTS',
      label: isPromotionOrg
        ? t('orgsFlow.tabsPartnerships', { count: eventsCount })
        : t('orgsFlow.tabsEvents', { count: eventsCount }),
    },
    { key: 'MEMBERS', label: t('orgsFlow.tabsMembers', { count: membersCount }) },
    { key: 'POSTS', label: t('orgsFlow.tabsPosts', { count: postsCount }) },
  ];

  return (
    <nav
      aria-label={t('orgsFlow.tabsAria')}
      className="mt-5 flex flex-wrap gap-2 border-t border-[#EDF2EE] pt-3 sm:gap-5"
    >
      {tabs.map((tab) => {
        const selected = activeTab === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            aria-pressed={selected}
            onClick={() => onSelect(tab.key)}
            className={`relative inline-flex min-h-11 items-center rounded-lg px-2.5 text-sm font-semibold transition-colors ${
              selected
                ? 'text-[#064E3B]'
                : 'text-[#475B50] hover:bg-[#EEF5F0] hover:text-[#064E3B]'
            }`}
          >
            <span>{tab.label}</span>
            {selected && (
              <span
                aria-hidden="true"
                className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[#064E3B]"
              />
            )}
          </button>
        );
      })}
    </nav>
  );
}

export function OrganizationTabsShell({
  mastheadHeader,
  eventsCount,
  membersCount,
  postsCount,
  isPromotionOrg = false,
  aboutSection,
  eventsSection,
  membersSection,
  postsSection,
  sidebar,
}: {
  mastheadHeader: ReactNode;
  eventsCount: number;
  membersCount: number;
  postsCount: number;
  isPromotionOrg?: boolean;
  aboutSection: ReactNode;
  eventsSection: ReactNode;
  membersSection: ReactNode;
  postsSection: ReactNode;
  sidebar: ReactNode;
}) {
  const [activeTab, setActiveTab] = useState<TabKey>('ALL');
  const show = (tab: Exclude<TabKey, 'ALL'>) => activeTab === 'ALL' || activeTab === tab;

  return (
    <div className="space-y-6">
      <article className="editorial-surface overflow-hidden rounded-2xl">
        {mastheadHeader}
        <div className="px-5 pb-4 sm:px-7">
          <OrganizationTabsBar
            eventsCount={eventsCount}
            membersCount={membersCount}
            postsCount={postsCount}
            isPromotionOrg={isPromotionOrg}
            activeTab={activeTab}
            onSelect={setActiveTab}
          />
        </div>
      </article>

      <div className="grid gap-6 lg:grid-cols-12">
        <div key={activeTab} className="ui-enter min-w-0 space-y-6 lg:col-span-8">
          {show('ABOUT') && aboutSection}
          {show('EVENTS') && eventsSection}
          {show('MEMBERS') && membersSection}
          {show('POSTS') && postsSection}
        </div>
        <div className="min-w-0 space-y-5 lg:col-span-4">{sidebar}</div>
      </div>
    </div>
  );
}
