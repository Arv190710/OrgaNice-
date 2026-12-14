import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Building2,
  Calendar,
  Handshake,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { eventCategoryLabels, eventFiltersSchema } from '@/lib/events';
import type { EventCategory } from '@/lib/event-categories';
import { listVisibleEvents } from '@/lib/server/events';
import { listVisibleOrganizations } from '@/lib/server/organizations';
import { organizationFiltersSchema } from '@/lib/organizations';
import { RoleWorkflowTabs } from '@/components/landing/RoleWorkflowTabs';
import { buildWebSiteJsonLd, serializeJsonLd } from '@/lib/structured-data';

export const dynamic = 'force-dynamic';

interface HighlightCard {
  id: string;
  title: string;
  organizerName: string;
  organizerVerified: boolean;
  categoryLabel: string;
  date: string;
  time: string;
  location: string;
  feeLabel: string;
  committeeOpen: boolean;
}

interface DirectoryOrgCard {
  id: string;
  slug: string;
  name: string;
  category: string;
  mission: string;
  verified: boolean;
}

export default async function HomePage() {
  const hasLiveConfig = Boolean(getPublicSupabaseConfig());
  let featuredEvents: HighlightCard[] = [];
  let featuredOrgs: DirectoryOrgCard[] = [];

  if (hasLiveConfig) {
    try {
      const [liveEventsPage, liveOrgsPage] = await Promise.all([
        listVisibleEvents(eventFiltersSchema.parse({ period: 'UPCOMING' })),
        listVisibleOrganizations(organizationFiltersSchema.parse({})),
      ]);

      featuredEvents = liveEventsPage.events
        .filter((evt) => evt.is_public && !evt.cancelled_at)
        .slice(0, 3)
        .map((evt) => ({
          id: evt.id,
          title: evt.title,
          organizerName: evt.organization_name,
          organizerVerified: evt.organizer_verified,
          categoryLabel:
            eventCategoryLabels[evt.category as EventCategory] ||
            evt.category.replaceAll('_', ' '),
          date: evt.event_date,
          time: evt.event_time,
          location: evt.is_online ? 'Online' : evt.location,
          feeLabel: evt.fee === 0 ? 'Free' : `Rp ${evt.fee.toLocaleString('id-ID')}`,
          committeeOpen: (evt.registration_roles || []).includes('COMMITTEE_MEMBER'),
        }));

      featuredOrgs = liveOrgsPage.organizations
        .filter((org) => org.isPublic)
        .slice(0, 3)
        .map((org) => ({
          id: org.id,
          slug: org.slug || org.id,
          name: org.name,
          category: org.category,
          mission: org.mission || org.description || 'Explore this organization and its public events.',
          verified: org.verifiedStatus === 'VERIFIED',
        }));
    } catch {
      featuredEvents = [];
      featuredOrgs = [];
    }
  }

  return (
    <div className="bg-[#F5F6F1] text-[#0C1712] overflow-x-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildWebSiteJsonLd()) }}
      />

      <header className="sticky top-0 z-30 border-b border-[rgba(4,57,39,0.12)] bg-[#FAFBF8]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2.5 text-base font-bold tracking-tight text-[#0C1712]"
          >
            <span className="flex size-8 items-center justify-center rounded-xl bg-[#043927] text-sm font-bold text-white">
              O
            </span>
            <span>OrgaNice</span>
          </Link>

          <nav aria-label="Landing navigation" className="flex flex-wrap items-center gap-1 sm:gap-2">
            <Link
              href="/events"
              className="inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-medium text-[#0C1712] hover:bg-[#EBF0EC]"
            >
              Events
            </Link>
            <Link
              href="/partners"
              className="inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-medium text-[#0C1712] hover:bg-[#EBF0EC]"
            >
              Partners &amp; Promoters
            </Link>
            <Link
              href="/organizations"
              className="inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-medium text-[#0C1712] hover:bg-[#EBF0EC]"
            >
              Organizations
            </Link>
            <Link
              href="/feed"
              className="inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-medium text-[#0C1712] hover:bg-[#EBF0EC]"
            >
              Community Feed
            </Link>
          </nav>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/login"
              className="btn-tactile inline-flex min-h-11 items-center rounded-full border border-[rgba(4,57,39,0.24)] bg-white px-4 py-2 text-sm font-semibold text-[#043927] hover:bg-[#EBF0EC]"
            >
              Sign in
            </Link>
            <Link
              href="/feed"
              className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#043927] px-5 py-2 text-sm font-semibold text-white hover:bg-[#064E3B]"
            >
              <span>Open workspace</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <section
        aria-labelledby="hero-heading"
        className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:py-20"
      >
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="space-y-6 lg:col-span-7">
            <p className="inline-flex items-center gap-2 rounded-full border border-[rgba(4,57,39,0.16)] bg-[#EBF0EC] px-3.5 py-1.5 text-xs font-semibold text-[#043927]">
              Event &amp; Partner Coordination Network
            </p>
            <h1
              id="hero-heading"
              className="text-3xl font-extrabold tracking-tight text-[#0C1712] sm:text-5xl sm:leading-[1.1]"
            >
              Where organizations, promoters, and committees run events together.
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-[#4B5E54] sm:text-lg">
              Publish public or member-scoped events, send consent-based partner and sponsorship invitations, and open organizing committee sign-ups on shared public records. Built for community collectives, event agencies, non-profits, and campus groups alike.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/partners"
                className="btn-tactile inline-flex min-h-11 items-center gap-2 rounded-full bg-[#043927] px-6 py-3 text-sm font-semibold text-white hover:bg-[#064E3B]"
              >
                <Handshake className="size-4" aria-hidden="true" />
                <span>Browse events &amp; partner calls</span>
              </Link>
              <Link
                href="/login"
                className="btn-tactile inline-flex min-h-11 items-center rounded-full border border-[rgba(4,57,39,0.24)] bg-white px-6 py-3 text-sm font-semibold text-[#043927] hover:bg-[#EBF0EC]"
              >
                Create account or sign in
              </Link>
              <Link
                href="/organizations"
                className="inline-flex min-h-11 items-center px-3 py-2 text-sm font-semibold text-[#043927] underline hover:text-[#064E3B]"
              >
                Explore organizations
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-[rgba(4,57,39,0.14)] bg-white p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(4,57,39,0.1)] pb-3">
                <div>
                  <h2 className="text-sm font-bold text-[#0C1712]">
                    Upcoming public event records
                  </h2>
                  <p className="text-xs text-[#4B5E54]">
                    Public events read directly from the connected registry
                  </p>
                </div>
                <span className="rounded-full bg-[#EBF0EC] px-3 py-1 text-xs font-semibold text-[#043927]">
                  Live Directory
                </span>
              </div>

              {featuredEvents.length > 0 ? (
                <ul className="space-y-3">
                  {featuredEvents.map((evt) => (
                    <li
                      key={evt.id}
                      className="rounded-2xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                        <span className="text-[#043927]">{evt.categoryLabel}</span>
                        <span className="text-[#4B5E54]">{evt.feeLabel}</span>
                      </div>
                      <h3 className="text-sm font-bold text-[#0C1712]">
                        <Link href={`/events/${evt.id}`} className="hover:underline">
                          {evt.title}
                        </Link>
                      </h3>
                      <p className="inline-flex items-center gap-1.5 text-xs text-[#4B5E54]">
                        <span>{evt.organizerName}</span>
                        {evt.organizerVerified && (
                          <ShieldCheck
                            className="size-3.5 text-[#059669]"
                            aria-label="Verified organization representation"
                          />
                        )}
                      </p>
                      <div className="flex flex-wrap gap-2 text-xs text-[#4B5E54]">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="size-3.5" aria-hidden="true" />
                          <span>{evt.date}</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3.5" aria-hidden="true" />
                          <span>{evt.location}</span>
                        </span>
                      </div>
                      {evt.committeeOpen && (
                        <div className="flex flex-wrap gap-2 pt-1 text-xs">
                          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 font-medium text-emerald-900">
                            Committee roles open
                          </span>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="rounded-2xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-5 space-y-2 text-sm text-[#4B5E54]">
                  <p className="font-semibold text-[#0C1712]">
                    No upcoming public events are published yet.
                  </p>
                  <p>
                    Organizations can publish events and invite partners once signed in.
                  </p>
                  <Link
                    href="/events/new"
                    className="inline-flex min-h-11 items-center font-semibold text-[#043927] underline"
                  >
                    Publish the first event
                  </Link>
                </div>
              )}

              <Link
                href="/events"
                className="btn-tactile inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full border border-[rgba(4,57,39,0.2)] bg-white px-4 py-2 text-sm font-semibold text-[#043927] hover:bg-[#EBF0EC]"
              >
                <span>View all upcoming events</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section
        id="roles"
        aria-labelledby="roles-heading"
        className="mx-auto max-w-7xl space-y-6 px-4 py-12 sm:px-6"
      >
        <div className="space-y-2 max-w-2xl">
          <h2 id="roles-heading" className="text-2xl font-bold text-[#0C1712] sm:text-3xl">
            Three roles, one shared event record
          </h2>
          <p className="text-base text-[#4B5E54]">
            Switch roles to see how event hosts, partner organizations, and organizing committee contributors coordinate on OrgaNice.
          </p>
        </div>
        <RoleWorkflowTabs />
      </section>

      <section
        aria-labelledby="directory-heading"
        className="mx-auto max-w-7xl space-y-6 px-4 py-12 sm:px-6"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <h2 id="directory-heading" className="text-2xl font-bold text-[#0C1712] sm:text-3xl">
              Built for the whole event ecosystem
            </h2>
            <p className="text-base text-[#4B5E54]">
              Independent developer networks, civic non-profits, media promoters, and student councils coordinate side by side.
            </p>
          </div>
          <Link
            href="/organizations"
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#043927] underline"
          >
            <span>Open organization directory</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        {featuredOrgs.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-3">
            {featuredOrgs.map((org) => (
              <article
                key={org.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[rgba(4,57,39,0.12)] bg-white p-5"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#043927]">
                    <span>{org.category}</span>
                    {org.verified && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[#043927]">
                        <ShieldCheck className="size-3.5 text-[#059669]" aria-hidden="true" />
                        Verified
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-[#0C1712]">{org.name}</h3>
                  <p className="line-clamp-3 text-sm text-[#4B5E54] leading-relaxed">{org.mission}</p>
                </div>
                <Link
                  href={`/org/${org.id}`}
                  className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#043927] underline"
                >
                  <Building2 className="size-4" aria-hidden="true" />
                  <span>View organization</span>
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-[rgba(4,57,39,0.12)] bg-white p-6 space-y-2 text-sm text-[#4B5E54]">
            <p className="font-semibold text-[#0C1712]">No public organizations are listed yet.</p>
            <p>Create an organization from your account and publish its profile to appear in the public directory.</p>
            <Link href="/organizations" className="inline-flex min-h-11 items-center font-semibold text-[#043927] underline">
              Open organization directory
            </Link>
          </div>
        )}
      </section>

      <section
        aria-labelledby="trust-heading"
        className="mx-auto max-w-7xl px-4 py-12 sm:px-6"
      >
        <div className="rounded-3xl border border-[rgba(4,57,39,0.12)] bg-white p-6 sm:p-10 space-y-6">
          <div className="space-y-2 max-w-2xl">
            <h2 id="trust-heading" className="text-2xl font-bold text-[#0C1712] sm:text-3xl">
              Clear trust boundaries by default
            </h2>
            <p className="text-base text-[#4B5E54]">
              Every public badge states strictly what the record proves.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-5 space-y-2">
              <Handshake className="size-5 text-[#043927]" aria-hidden="true" />
              <h3 className="text-base font-bold text-[#0C1712]">Consent-based partnerships</h3>
              <p className="text-sm leading-relaxed text-[#4B5E54]">
                Invited promoters, sponsors, and media partners appear publicly on an event page only after confirming the invitation.
              </p>
            </div>
            <div className="rounded-2xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-5 space-y-2">
              <ShieldCheck className="size-5 text-[#059669]" aria-hidden="true" />
              <h3 className="text-base font-bold text-[#0C1712]">Scoped verification</h3>
              <p className="text-sm leading-relaxed text-[#4B5E54]">
                Verified organization badges confirm institutional or entity representation. Verification does not audit finances or guarantee event quality.
              </p>
            </div>
            <div className="rounded-2xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-5 space-y-2">
              <BookOpen className="size-5 text-[#043927]" aria-hidden="true" />
              <h3 className="text-base font-bold text-[#0C1712]">Public event journals</h3>
              <p className="text-sm leading-relaxed text-[#4B5E54]">
                Organizers publish post-event outcomes and lessons learned directly alongside completed event records, with clear editorial ownership.
              </p>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-[rgba(4,57,39,0.12)] bg-[#FAFBF8]">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          <div className="space-y-2">
            <p className="text-base font-bold text-[#043927]">OrgaNice</p>
            <p className="text-sm text-[#4B5E54]">
              Connecting organizations, event promoters, sponsors, and organizing committees on shared public event records.
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#043927]">
              Discovery
            </h3>
            <ul className="space-y-1 text-sm">
              <li>
                <Link href="/events" className="inline-flex min-h-11 items-center text-[#0C1712] hover:underline">
                  Events directory
                </Link>
              </li>
              <li>
                <Link href="/partners" className="inline-flex min-h-11 items-center text-[#0C1712] hover:underline">
                  Partners &amp; promoters hub
                </Link>
              </li>
              <li>
                <Link href="/organizations" className="inline-flex min-h-11 items-center text-[#0C1712] hover:underline">
                  Organizations directory
                </Link>
              </li>
            </ul>
          </div>
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#043927]">
              Collaboration
            </h3>
            <ul className="space-y-1 text-sm">
              <li>
                <Link href="/feed" className="inline-flex min-h-11 items-center text-[#0C1712] hover:underline">
                  Community feed
                </Link>
              </li>
              <li>
                <Link href="/dashboard/org" className="inline-flex min-h-11 items-center text-[#0C1712] hover:underline">
                  Organization workspace
                </Link>
              </li>
              <li>
                <Link href="/events/new" className="inline-flex min-h-11 items-center text-[#0C1712] hover:underline">
                  Publish an event
                </Link>
              </li>
            </ul>
          </div>
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#043927]">
              Account
            </h3>
            <ul className="space-y-1 text-sm">
              <li>
                <Link href="/login" className="inline-flex min-h-11 items-center text-[#0C1712] hover:underline">
                  Sign in
                </Link>
              </li>
              <li>
                <Link href="/register" className="inline-flex min-h-11 items-center text-[#0C1712] hover:underline">
                  Create account
                </Link>
              </li>
              <li>
                <Link href="/connections" className="inline-flex min-h-11 items-center text-[#0C1712] hover:underline">
                  Connections directory
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
}
