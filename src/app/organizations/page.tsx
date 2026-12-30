import type { Metadata } from 'next';
import Link from 'next/link';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { organizationCategories, organizationFiltersSchema } from '@/lib/organizations';
import { decodeOrganizationCursor, listVisibleOrganizations } from '@/lib/server/organizations';
import { FeedText } from '@/components/feed/FeedText';
import { MediaImage } from '@/components/ui/MediaImage';
import { OrganizationVerifiedBadge } from '@/components/ui/IdentityBadges';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Organizations',
  description:
    'Discover verified organizations, promoters, and community collectives, and request membership when recruitment is open.',
};

export default async function OrganizationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!getPublicSupabaseConfig()) {
    return (
      <div className="mx-auto max-w-xl space-y-3 p-8">
        <h1 className="text-2xl font-bold">Organization discovery is unavailable</h1>
        <p className="text-sm text-slate-600">
          The organization service is not configured. Please contact the site operator.
        </p>
      </div>
    );
  }
  const parsed = organizationFiltersSchema.safeParse(await searchParams);
  let valid = parsed.success;
  if (parsed.success) {
    try {
      decodeOrganizationCursor(parsed.data.cursor);
    } catch {
      valid = false;
    }
  }
  if (!parsed.success || !valid) {
    return (
      <div className="mx-auto max-w-xl space-y-4 p-8">
        <h1 className="text-2xl font-bold">Check your organization filters</h1>
        <p className="text-sm text-slate-600">Use a supported search, category or page filter.</p>
        <Link href="/organizations" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">
          <FeedText k="organizations.clearFilters" />
        </Link>
      </div>
    );
  }
  const filters = parsed.data;
  const { organizations, nextCursor, categories: visibleCategories } = await listVisibleOrganizations(filters);
  const categories = [
    ...new Set([
      ...organizationCategories,
      ...visibleCategories,
      ...(filters.category === 'ALL' ? [] : [filters.category]),
    ]),
  ];
  const next = new URLSearchParams();
  for (const key of ['q', 'category', 'verified', 'recruitment'] as const) {
    if (filters[key] && filters[key] !== 'ALL') next.set(key, filters[key]);
  }
  if (nextCursor) next.set('cursor', nextCursor);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F1F18] sm:text-3xl"><FeedText k="organizations.title" /></h1>
          <p className="mt-2 max-w-prose text-sm text-[#475B50]">
            <FeedText k="organizations.description" />
          </p>
        </div>
        <Link
          href="/account"
          className="btn-tactile inline-flex min-h-11 items-center rounded-full bg-[#064E3B] px-5 py-2 text-sm font-semibold text-white hover:bg-[#043927]"
        >
          <FeedText k="organizations.create" />
        </Link>
      </div>

      <form key={JSON.stringify(filters)} action="/organizations" className="editorial-surface space-y-4 rounded-2xl p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 [&>label]:min-w-0">
          <label className="text-sm font-semibold text-[#0F1F18]">
            <FeedText k="organizations.search" />
            <input
              type="search"
              name="q"
              defaultValue={filters.q}
              maxLength={100}
              className="mt-1 min-h-11 min-w-0 w-full rounded-xl border border-[#DFE7E0] bg-[#FAFBF8] px-3 py-2 text-sm focus:border-[#064E3B] focus:bg-white"
            />
          </label>
          <label className="text-sm font-semibold text-[#0F1F18]">
            <FeedText k="organizations.category" />
            <select
              name="category"
              defaultValue={filters.category}
              className="mt-1 min-h-11 w-full rounded-xl border border-[#DFE7E0] bg-[#FAFBF8] px-3 py-2 text-sm focus:border-[#064E3B] focus:bg-white"
            >
              <option value="ALL"><FeedText k="organizations.allCategories" /></option>
              {categories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>
          </label>
          <label className="text-sm font-semibold text-[#0F1F18]">
            <FeedText k="organizations.representation" />
            <select
              name="verified"
              defaultValue={filters.verified}
              className="mt-1 min-h-11 w-full rounded-xl border border-[#DFE7E0] bg-[#FAFBF8] px-3 py-2 text-sm focus:border-[#064E3B] focus:bg-white"
            >
              <option value="ALL"><FeedText k="organizations.allOrganizations" /></option>
              <option value="VERIFIED"><FeedText k="orgsFlow.verifiedRepresentation" /></option>
            </select>
          </label>
          <label className="text-sm font-semibold text-[#0F1F18]">
            <FeedText k="organizations.recruitment" />
            <select
              name="recruitment"
              defaultValue={filters.recruitment}
              className="mt-1 min-h-11 w-full rounded-xl border border-[#DFE7E0] bg-[#FAFBF8] px-3 py-2 text-sm focus:border-[#064E3B] focus:bg-white"
            >
              <option value="ALL"><FeedText k="organizations.anyStatus" /></option>
              <option value="OPEN"><FeedText k="orgsFlow.openRecruitment" /></option>
            </select>
          </label>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            className="btn-tactile min-h-11 rounded-full bg-[#064E3B] px-5 py-2 text-sm font-semibold text-white hover:bg-[#043927]"
          >
            <FeedText k="organizations.applyFilters" />
          </button>
          <Link href="/organizations" className="inline-flex min-h-11 items-center text-sm font-semibold text-[#475B50] underline hover:text-[#064E3B]">
            <FeedText k="organizations.clearFilters" />
          </Link>
        </div>
      </form>

      {organizations.length ? (
        <div className="grid gap-5 md:grid-cols-2">
          {organizations.map((organization) => {
            const initials = organization.name
              .split(/\s+/)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase() || '')
              .join('');
            const cover =
              organization.coverUrl ||
              (organization.orgType === 'PROMOTION'
                ? '/images/ui/event-thumb-community.jpg'
                : '/images/ui/org-cover-botanical.jpg');
            return (
              <article
                key={organization.id}
                className="editorial-card ui-enter flex min-w-0 flex-col overflow-hidden rounded-2xl"
              >
                <div className="relative h-36 overflow-hidden border-b border-[#DFE7E0] bg-[#EBF0EC]">
                  <MediaImage src={cover} alt="" className="h-full w-full object-cover" />
                </div>
                <div className="flex flex-1 flex-col gap-3 p-5">
                  <div className="flex min-w-0 items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#064E3B] text-xs font-bold text-white"
                      >
                        {initials || 'OR'}
                      </span>
                      <div className="min-w-0">
                        <h2 className="[overflow-wrap:anywhere] text-lg font-bold text-[#0F1F18]">
                          <Link href={`/org/${organization.id}`} className="hover:text-[#064E3B] hover:underline">
                            {organization.name}
                          </Link>
                        </h2>
                        <p className="mt-0.5 truncate text-xs text-[#475B50]">{organization.category}</p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        organization.orgType === 'PROMOTION'
                          ? 'border border-[#E5D3A3] bg-[#FFFBEB] text-[#78350F]'
                          : 'bg-[#EEF5F0] text-[#064E3B]'
                      }`}
                    >
                      <FeedText k={organization.orgType === 'PROMOTION' ? 'orgsFlow.typePromotion' : 'orgsFlow.typeCommunity'} />
                    </span>
                  </div>

                  <p className="line-clamp-2 [overflow-wrap:anywhere] text-sm leading-relaxed text-[#475B50]">
                    {organization.mission || organization.description || <FeedText k="orgsFlow.emptyCardDesc" />}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#475B50]">
                    <span>
                      {organization.memberCount}{' '}
                      <FeedText k={organization.memberCount === 1 ? 'orgsFlow.activeMemberOne' : 'orgsFlow.activeMemberMany'} />
                    </span>
                    <span>
                      ·{' '}
                      <FeedText
                        k={
                          organization.openRecruitment && organization.isPublic
                            ? 'orgsFlow.recruitmentOpen'
                            : organization.openRecruitment
                              ? 'orgsFlow.recruitmentAwaitsPublic'
                              : 'orgsFlow.recruitmentClosed'
                        }
                      />
                    </span>
                    <span>
                      · <FeedText k={organization.isPublic ? 'orgsFlow.publicWorkspace' : 'orgsFlow.privateWorkspace'} />
                    </span>
                  </div>

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-[#EDF2EE] pt-3">
                    <OrganizationVerifiedBadge verified={organization.verifiedStatus === 'VERIFIED'} />
                    <Link
                      href={`/org/${organization.id}`}
                      className="btn-tactile ml-auto inline-flex min-h-10 items-center rounded-full border border-[#CFE0D4] bg-white px-4 py-1.5 text-xs font-semibold text-[#064E3B] hover:bg-[#EEF5F0]"
                    >
                      <FeedText k="orgsFlow.viewOrganization" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="editorial-surface space-y-3 rounded-2xl p-8">
          <h2 className="text-lg font-bold"><FeedText k="orgsFlow.noOrgsFound" /></h2>
          <p className="text-sm text-[#475B50]">
            <FeedText k="orgsFlow.noOrgsDesc" />
          </p>
          <Link href="/organizations" className="inline-flex min-h-11 items-center font-semibold text-[#064E3B] underline">
            <FeedText k="orgsFlow.browseAllOrgs" />
          </Link>
        </div>
      )}

      {nextCursor && (
        <Link
          href={`/organizations?${next}`}
          className="inline-flex min-h-11 items-center rounded-full border border-[#CFE0D4] bg-white px-5 py-2 text-sm font-semibold text-[#064E3B]"
        >
          <FeedText k="orgsFlow.nextOrgs" />
        </Link>
      )}
      <p className="text-sm text-[#475B50]">
        <FeedText k="orgsFlow.verificationFootnote" />
      </p>
    </div>
  );
}
