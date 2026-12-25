import Link from 'next/link';
import { ArrowRight, MapPin, Users } from 'lucide-react';
import type { VisibleOrganization } from '@/lib/organizations';
import { cn } from '@/lib/utils';
import { AvatarBadge } from '../ui/AvatarBadge';
import { OrganizationVerifiedBadge } from '../ui/IdentityBadges';

export interface OrganizationDiscoveryCardProps {
  organization: VisibleOrganization;
  actionLabel?: string;
  className?: string;
}

export function OrganizationDiscoveryCard({
  organization,
  actionLabel = 'Visit organization',
  className,
}: OrganizationDiscoveryCardProps) {
  const verified = organization.verifiedStatus === 'VERIFIED';

  return (
    <article
      className={cn(
        'flex flex-col justify-between gap-3 rounded-2xl border border-[#DFE7E0] bg-white p-4 shadow-[var(--shadow-card)] transition-colors duration-150 hover:border-[#047857]/45',
        className
      )}
    >
      <div className="space-y-2.5">
        <div className="flex items-start gap-3">
          <AvatarBadge
            name={organization.name}
            src={organization.logoUrl || null}
            className="size-10 shrink-0 text-xs"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="truncate text-sm font-bold text-[#0F1F18]">
                <Link
                  href={`/org/${organization.slug}`}
                  className="hover:text-[#064E3B] focus-visible:outline-2 focus-visible:outline-[#064E3B]"
                >
                  {organization.name}
                </Link>
              </h3>
              <OrganizationVerifiedBadge verified={verified} />
            </div>
            <p className="mt-0.5 text-xs font-medium text-[#047857]">
              {organization.category}
              {organization.openRecruitment ? ' · Open recruitment' : ''}
            </p>
          </div>
        </div>

        {(organization.mission || organization.description) && (
          <p className="line-clamp-2 text-xs leading-relaxed text-[#475B50]">
            {organization.mission || organization.description}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DFE7E0]/70 pt-2.5">
        <div className="flex flex-wrap items-center gap-3 text-xs text-[#475B50]">
          <span className="inline-flex items-center gap-1">
            <Users className="size-3.5 text-[#047857]" aria-hidden="true" />
            <span>
              {organization.memberCount} {organization.memberCount === 1 ? 'member' : 'members'}
            </span>
          </span>
          {organization.institutionAffiliation && (
            <span className="inline-flex items-center gap-1 truncate max-w-[140px]">
              <MapPin className="size-3.5 shrink-0 text-[#047857]" aria-hidden="true" />
              <span className="truncate">{organization.institutionAffiliation}</span>
            </span>
          )}
        </div>

        <Link
          href={`/org/${organization.slug}`}
          className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-[#DFE7E0] bg-[#F9FAF8] px-3 text-xs font-semibold text-[#064E3B] transition-colors hover:border-[#047857] hover:bg-[#EEF5F0] focus-visible:outline-2 focus-visible:outline-[#064E3B] sm:min-h-8"
        >
          <span>{actionLabel}</span>
          <ArrowRight className="size-3.5 shrink-0" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
