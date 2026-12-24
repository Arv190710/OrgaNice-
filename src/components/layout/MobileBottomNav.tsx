'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Building2, Calendar, Handshake, Home, User } from 'lucide-react';

interface MobileBottomNavProps {
  profileHref: string;
}

export function MobileBottomNav({ profileHref }: MobileBottomNavProps) {
  const pathname = usePathname();

  const items = [
    {
      label: 'Feed',
      href: '/feed',
      icon: Home,
      isActive: pathname === '/feed' || pathname.startsWith('/posts/'),
    },
    {
      label: 'Events',
      href: '/events',
      icon: Calendar,
      isActive: pathname.startsWith('/events') || pathname.startsWith('/journals'),
    },
    {
      label: 'Partners',
      href: '/partners',
      icon: Handshake,
      isActive: pathname.startsWith('/partners'),
    },
    {
      label: 'Orgs',
      href: '/organizations',
      icon: Building2,
      isActive: pathname.startsWith('/organizations') || pathname.startsWith('/org/'),
    },
    {
      label: 'Profile',
      href: profileHref,
      icon: User,
      isActive: pathname.startsWith('/profile') || pathname === '/account',
    },
  ];

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="fixed bottom-0 inset-x-0 z-30 border-t border-[rgba(4,57,39,0.12)] bg-[#FAFBF8]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid grid-cols-5">
        {items.map(({ label, href, icon: Icon, isActive }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={isActive ? 'page' : undefined}
              className={`btn-tactile relative flex min-h-12 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-xs transition-colors ${
                isActive
                  ? 'font-bold text-[#064E3B]'
                  : 'font-medium text-[#4B5E54] hover:text-[#0C1712]'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 inset-x-3 h-0.5 rounded-full bg-[#064E3B]"
                />
              )}
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-full">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
