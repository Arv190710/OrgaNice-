import Image from 'next/image';
import { CheckCircle2 } from 'lucide-react';

function MindmapConnector({
  direction,
}: {
  direction: 'right-to-left' | 'left-to-right';
}) {
  const startX = direction === 'right-to-left' ? 750 : 250;
  const endX = direction === 'right-to-left' ? 250 : 750;

  return (
    <div aria-hidden="true" className="my-1 flex justify-center">
      {/* Mobile vertical connector */}
      <div className="flex flex-col items-center md:hidden">
        <span className="size-2.5 bg-[#34D399]" />
        <span className="h-8 w-0.5 bg-[#34D399]" />
        <span className="size-2.5 bg-[#34D399]" />
      </div>

      {/* Desktop stepped mindmap connector line */}
      <svg
        width={1000}
        height={64}
        viewBox="0 0 1000 64"
        shapeRendering="crispEdges"
        className="hidden h-14 w-full md:block"
      >
        <path
          d={`M ${startX} 0 V 32 H ${endX} V 64`}
          fill="none"
          stroke="#34D399"
          strokeWidth={3}
        />
        <rect x={startX - 5} y={0} width={10} height={8} fill="#A7F3D0" />
        <rect x={495} y={27} width={10} height={10} fill="#FCD34D" />
        <rect x={endX - 5} y={56} width={10} height={8} fill="#A7F3D0" />
      </svg>
    </div>
  );
}

export function CommunityMindmap() {
  return (
    <div className="space-y-0">
      {/* Node 1: Students & Volunteers (Illustration Left, Explanation Right) */}
      <article className="grid gap-6 rounded-2xl border border-[#A7F3D0]/25 bg-white p-5 text-[#0C1712] shadow-card sm:p-6 md:grid-cols-12 md:items-center md:gap-8">
        <div className="min-w-0 overflow-hidden rounded-xl border border-[rgba(4,57,39,0.14)] bg-[#FAFBF8] md:col-span-6">
          <Image
            src="/images/landing/mindmap-students.jpg"
            alt="8-bit campus welcome booth where students and community volunteers gather and register together"
            width={1344}
            height={756}
            sizes="(max-width: 768px) 100vw, 560px"
            className="block h-auto w-full object-cover"
          />
        </div>
        <div className="space-y-3.5 md:col-span-6">
          <p className="inline-flex items-center gap-2 rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1 font-mono text-xs font-semibold text-[#064E3B]">
            <span>01</span>
            <span>Students &amp; Volunteers</span>
          </p>
          <h3 className="text-xl font-bold tracking-tight text-[#0C1712] sm:text-2xl">
            Find your crowd and step into real projects
          </h3>
          <p className="text-sm leading-relaxed text-[#4B5E54] sm:text-base">
            Whether you are a first-year student looking for a club or a weekend volunteer ready to pitch in, see which campus groups and causes are active near you.
          </p>
          <ul className="space-y-2 pt-1 text-sm text-[#0C1712]">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#047857]" aria-hidden="true" />
              <span>Join open events as a participant, competitor, volunteer, or organizing crew</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#047857]" aria-hidden="true" />
              <span>Spot organizations with open recruitment without guessing who is still active</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#047857]" aria-hidden="true" />
              <span>Follow communities and connect with peers after mutual confirmation</span>
            </li>
          </ul>
        </div>
      </article>

      <MindmapConnector direction="right-to-left" />

      {/* Node 2: Organizations & Organizers (Explanation Left, Illustration Right) */}
      <article className="grid gap-6 rounded-2xl border border-[#A7F3D0]/25 bg-white p-5 text-[#0C1712] shadow-card sm:p-6 md:grid-cols-12 md:items-center md:gap-8">
        <div className="order-2 space-y-3.5 md:order-1 md:col-span-6">
          <p className="inline-flex items-center gap-2 rounded-md border border-[#BAE6FD] bg-[#F0F9FF] px-2.5 py-1 font-mono text-xs font-semibold text-[#0369A1]">
            <span>02</span>
            <span>Organizations &amp; Organizers</span>
          </p>
          <h3 className="text-xl font-bold tracking-tight text-[#0C1712] sm:text-2xl">
            Reach across campuses and coordinate your team
          </h3>
          <p className="text-sm leading-relaxed text-[#4B5E54] sm:text-base">
            Connect directly with student representatives, nonprofits, and event leads from one workspace so club outreach, registrations, and recaps stay in sync.
          </p>
          <ul className="space-y-2 pt-1 text-sm text-[#0C1712]">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#047857]" aria-hidden="true" />
              <span>Publish events with capacity caps, deadlines, and open crew spots</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#047857]" aria-hidden="true" />
              <span>Recruit members and share tasks across your organizing committee</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#047857]" aria-hidden="true" />
              <span>Save post-event journals so next year&apos;s leads inherit real notes</span>
            </li>
          </ul>
        </div>
        <div className="order-1 min-w-0 overflow-hidden rounded-xl border border-[rgba(4,57,39,0.14)] bg-[#FAFBF8] md:order-2 md:col-span-6">
          <Image
            src="/images/landing/mindmap-organizer.jpg"
            alt="8-bit split illustration showing an organization coordinator at a desk reaching out to a student on campus"
            width={1344}
            height={756}
            sizes="(max-width: 768px) 100vw, 560px"
            className="block h-auto w-full object-cover"
          />
        </div>
      </article>

      <MindmapConnector direction="left-to-right" />

      {/* Node 3: Promoters & Partners (Illustration Left, Explanation Right) */}
      <article className="grid gap-6 rounded-2xl border border-[#A7F3D0]/25 bg-white p-5 text-[#0C1712] shadow-card sm:p-6 md:grid-cols-12 md:items-center md:gap-8">
        <div className="min-w-0 overflow-hidden rounded-xl border border-[rgba(4,57,39,0.14)] bg-[#FAFBF8] md:col-span-6">
          <Image
            src="/images/landing/mindmap-partners.jpg"
            alt="8-bit campus meeting room where an event organizer and a community partner shake hands over a stamped agreement"
            width={1344}
            height={756}
            sizes="(max-width: 768px) 100vw, 560px"
            className="block h-auto w-full object-cover"
          />
        </div>
        <div className="space-y-3.5 md:col-span-6">
          <p className="inline-flex items-center gap-2 rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 font-mono text-xs font-semibold text-[#B45309]">
            <span>03</span>
            <span>Promoters &amp; Partners</span>
          </p>
          <h3 className="text-xl font-bold tracking-tight text-[#0C1712] sm:text-2xl">
            Seal event collaborations with mutual consent
          </h3>
          <p className="text-sm leading-relaxed text-[#4B5E54] sm:text-base">
            Sponsors, media partners, venues, and community promoters review invitations and confirm the events they back before anything appears publicly.
          </p>
          <ul className="space-y-2 pt-1 text-sm text-[#0C1712]">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#047857]" aria-hidden="true" />
              <span>Discover upcoming student and community events seeking support</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#047857]" aria-hidden="true" />
              <span>Accept or decline partner invitations cleanly on your own terms</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#047857]" aria-hidden="true" />
              <span>Show confirmed partner credits alongside the host organization</span>
            </li>
          </ul>
        </div>
      </article>
    </div>
  );
}
