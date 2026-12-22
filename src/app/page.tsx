import Link from 'next/link';
import Image from 'next/image';
import { buildWebSiteJsonLd, serializeJsonLd } from '@/lib/structured-data';
import { LandingHeader } from '@/components/landing/LandingHeader';
import { CommunityMindmap } from '@/components/landing/CommunityMindmap';
import {
  PixelTopicGlyph,
  type PixelTopicId,
} from '@/components/landing/PixelArt';

interface TopicShowcase {
  id: PixelTopicId;
  title: string;
  caption: string;
}

const COMMUNITY_TOPICS: TopicShowcase[] = [
  {
    id: 'academic',
    title: 'Academic',
    caption: 'Study circles and symposia',
  },
  {
    id: 'arts',
    title: 'Arts & Creativity',
    caption: 'Performances and showcases',
  },
  {
    id: 'technology',
    title: 'Technology',
    caption: 'Workshops and hack nights',
  },
  {
    id: 'sports',
    title: 'Sports',
    caption: 'Leagues and campus teams',
  },
  {
    id: 'social-impact',
    title: 'Social Impact',
    caption: 'Volunteering and outreach',
  },
  {
    id: 'general',
    title: 'General & Campus',
    caption: 'Fairs, clubs, and socials',
  },
];

export default function HomePage() {
  return (
    <div className="overflow-x-clip bg-[#F5F6F1] text-[#0C1712]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildWebSiteJsonLd()) }}
      />

      <LandingHeader />

      {/* Hero: Hook CTAs to /login & /register + High-Detail 8-Bit Campus Scene */}
      <section
        id="hero-login"
        aria-labelledby="hero-heading"
        className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:py-20"
      >
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
          <div className="min-w-0 space-y-6 lg:col-span-5">
            <h1
              id="hero-heading"
              className="text-balance text-[clamp(2rem,3.8vw,3.125rem)] font-bold leading-[1.08] tracking-[-0.025em] text-[#0C1712]"
            >
              Find your people and make community projects happen.
            </h1>

            <p className="max-w-lg text-base leading-relaxed text-[#4B5E54] sm:text-lg">
              Discover student clubs, open competitions, and local volunteer teams in one shared campus hub.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/login"
                className="btn-tactile inline-flex min-h-11 items-center rounded-xl bg-[#043927] px-6 py-3 text-sm font-semibold text-white hover:bg-[#064E3B]"
              >
                Sign in to OrgaNice
              </Link>
              <Link
                href="/register"
                className="btn-tactile inline-flex min-h-11 items-center rounded-xl border border-[rgba(4,57,39,0.24)] bg-white px-6 py-3 text-sm font-semibold text-[#043927] hover:bg-[#EBF0EC]"
              >
                Create an account
              </Link>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-7">
            <div className="pixel-stepped-frame pixel-grid-canvas rounded-xl p-3 sm:p-4">
              <div className="overflow-hidden rounded-lg border border-[rgba(4,57,39,0.12)] bg-[#DCEEEB]">
                <Image
                  src="/images/landing/hero-campus.jpg"
                  alt="8-bit campus plaza with students, club tables, tree-lined brick buildings, and an OrgaNice event kiosk"
                  width={1344}
                  height={756}
                  priority
                  decoding="sync"
                  sizes="(max-width: 1024px) 100vw, 720px"
                  className="block h-auto w-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6" aria-hidden="true">
        <div className="pixel-divider" />
      </div>

      {/* Section 2: Community Topic Visual Showcase (Non-CTA informational grid) */}
      <section
        id="topics"
        aria-labelledby="topics-heading"
        className="border-b border-[rgba(4,57,39,0.12)] bg-white py-12 sm:py-16"
      >
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:items-center lg:gap-12">
          <div className="space-y-3 lg:col-span-4">
            <h2
              id="topics-heading"
              className="text-2xl font-bold tracking-tight text-[#0C1712] sm:text-3xl"
            >
              Spaces built for every group on campus
            </h2>
            <p className="text-sm leading-relaxed text-[#4B5E54] sm:text-base">
              Academic circles, creative showcases, tech workshops, sports leagues, and neighborhood volunteer drives live side by side inside OrgaNice.
            </p>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:col-span-8 lg:grid-cols-3">
            {COMMUNITY_TOPICS.map((topic) => (
              <div
                key={topic.id}
                className="flex items-start gap-3 rounded-xl border border-[rgba(4,57,39,0.14)] bg-[#FAFBF8] p-4"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-[rgba(4,57,39,0.14)] bg-white">
                  <PixelTopicGlyph topic={topic.id} className="size-7" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0C1712]">
                    {topic.title}
                  </p>
                  <p className="mt-0.5 text-xs leading-snug text-[#4B5E54]">
                    {topic.caption}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 3: Connected 3-Part Mindmap (Students/Volunteers -> Organizers -> Promoters/Partners) */}
      <section
        id="how-it-works"
        aria-labelledby="mindmap-heading"
        className="bg-[#043927] py-14 text-white sm:py-18"
      >
        <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6">
          <div className="max-w-2xl space-y-2">
            <h2
              id="mindmap-heading"
              className="text-2xl font-bold tracking-tight text-white sm:text-3xl"
            >
              How students, organizers, and partners connect
            </h2>
            <p className="text-base leading-relaxed text-[#D1FAE5]">
              One shared path from campus discovery to organized events and confirmed local collaborations.
            </p>
          </div>

          <CommunityMindmap />
        </div>
      </section>

      {/* Closing Hook + Street & Skyline Panorama */}
      <section aria-labelledby="closing-heading" className="bg-[#F5F6F1] pt-14 sm:pt-18">
        <div className="mx-auto max-w-2xl space-y-5 px-4 text-center sm:px-6">
          <h2
            id="closing-heading"
            className="text-2xl font-bold tracking-tight text-[#0C1712] sm:text-4xl"
          >
            Ready to meet your people on campus?
          </h2>
          <p className="text-base leading-relaxed text-[#4B5E54]">
            Sign in or create an account to join organizations, follow upcoming events, and collaborate across campus.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              href="/register"
              className="btn-tactile inline-flex min-h-11 items-center rounded-xl bg-[#043927] px-6 py-3 text-sm font-semibold text-white hover:bg-[#064E3B]"
            >
              Create a free account
            </Link>
            <Link
              href="/login"
              className="btn-tactile inline-flex min-h-11 items-center rounded-xl border border-[rgba(4,57,39,0.24)] bg-white px-6 py-3 text-sm font-semibold text-[#043927] hover:bg-[#EBF0EC]"
            >
              Sign in
            </Link>
          </div>
        </div>

        <div className="mx-auto mt-10 max-w-7xl px-4 sm:px-6">
          <div className="overflow-hidden rounded-t-xl border border-b-0 border-[rgba(4,57,39,0.14)] bg-[#CBE5E2]">
            <Image
              src="/images/landing/campus-street.jpg"
              alt="Wide 8-bit campus and community streetfront beneath a layered skyline"
              width={1344}
              height={756}
              loading="eager"
              sizes="(max-width: 1280px) 100vw, 1232px"
              className="block max-h-[260px] w-full object-cover object-[50%_78%] sm:max-h-[380px] lg:max-h-[440px]"
            />
          </div>
        </div>
      </section>

      {/* Practical Footer (landing anchors & auth entry only) */}
      <footer className="border-t border-[rgba(4,57,39,0.14)] bg-[#FAFBF8]">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center gap-2.5 text-base font-bold text-[#043927]"
            >
              <Image
                src="/images/landing/organice-logo.png"
                alt=""
                width={32}
                height={32}
                loading="eager"
                aria-hidden="true"
                className="size-8 shrink-0 object-contain [image-rendering:pixelated]"
              />
              <span>OrgaNice</span>
            </Link>
            <p className="max-w-md text-xs leading-relaxed text-[#4B5E54]">
              Connecting students, clubs, nonprofits, event organizers, and community partners.
            </p>
          </div>

          <nav aria-label="Footer links" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <a href="#topics" className="inline-flex min-h-11 items-center font-medium text-[#0C1712] hover:text-[#043927] hover:underline">
              Topics
            </a>
            <a href="#how-it-works" className="inline-flex min-h-11 items-center font-medium text-[#0C1712] hover:text-[#043927] hover:underline">
              How it works
            </a>
            <Link href="/login" className="inline-flex min-h-11 items-center font-medium text-[#0C1712] hover:text-[#043927] hover:underline">
              Sign in
            </Link>
            <Link href="/register" className="inline-flex min-h-11 items-center font-semibold text-[#043927] hover:underline">
              Create account
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
