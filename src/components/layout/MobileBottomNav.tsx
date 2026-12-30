'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Building2, Calendar, Compass, Home, User } from 'lucide-react';
import { useI18n } from '@/lib/i18n';

export function MobileBottomNav({ profileHref }: { profileHref?: string }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const resolvedProfileHref = profileHref || '/profile';

  const items = [
    {
      label: t('shell.bottomNavHome'),
      href: '/feed',
      icon: Home,
      isActive: pathname === '/feed' || pathname.startsWith('/posts/'),
    },
    {
      label: t('shell.bottomNavExplore'),
      href: '/topics',
      icon: Compass,
      isActive: pathname.startsWith('/topics'),
    },
    {
      label: t('shell.bottomNavEvents'),
      href: '/events',
      icon: Calendar,
      isActive: pathname.startsWith('/events') || pathname.startsWith('/journals'),
    },
    {
      label: t('shell.bottomNavOrgs'),
      href: '/organizations',
      icon: Building2,
      isActive: pathname.startsWith('/organizations') || pathname.startsWith('/org/') || pathname === '/dashboard/org',
    },
    {
      label: t('shell.bottomNavProfile'),
      href: resolvedProfileHref,
      icon: User,
      isActive: pathname.startsWith('/profile') || pathname === '/account' || pathname === '/settings',
    },
  ];

  return (
    <nav
      aria-label={t('shell.mobileBottomNavAria')}
      className="fixed bottom-0 left-0 right-0 z-40 flex h-16 items-center justify-around border-t border-[#DFE7E0] bg-white px-2 pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_10px_rgba(4,57,39,0.06)] md:hidden"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={item.isActive ? 'page' : undefined}
            className={`flex min-h-12 min-w-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-[11px] font-medium transition-colors ${
              item.isActive
                ? 'text-[#064E3B] font-semibold'
                : 'text-[#475B50] hover:text-[#0F1F18]'
            }`}
          >
            <Icon
              className={`size-5 shrink-0 ${item.isActive ? 'text-[#064E3B]' : 'text-[#475B50]'}`}
              aria-hidden="true"
            />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
