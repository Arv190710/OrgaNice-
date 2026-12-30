import Link from 'next/link';
import { Handshake, ShieldCheck } from 'lucide-react';
import { FeedText } from '@/components/feed/FeedText';
import { LocalizedPartnerRole } from '@/components/ui/LocalizedLabels';
import { MediaImage } from '@/components/ui/MediaImage';
import type { PublicEventPartner } from '@/lib/partners';

export function EventPartnersPanel({
  partners,
  canManage = false,
  manageHref,
}: {
  partners: PublicEventPartner[];
  canManage?: boolean;
  manageHref?: string;
}) {
  return (
    <section
      aria-labelledby="event-partners-heading"
      className="rounded-2xl border border-[rgba(4,57,39,0.12)] bg-white p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 id="event-partners-heading" className="flex items-center gap-2 text-lg font-semibold text-[#0C1712]">
            <Handshake className="size-5 text-[#043927]" aria-hidden="true" />
            <span><FeedText k="partnersFlow.confirmedPartnersHeading" /></span>
          </h2>
          <p className="text-xs text-[#4B5E54]">
            <FeedText k="partnersFlow.confirmedPartnersDesc" />
          </p>
        </div>
        {canManage && manageHref && (
          <Link
            href={manageHref}
            className="btn-tactile inline-flex min-h-11 items-center rounded-lg border border-[rgba(4,57,39,0.2)] bg-[#FAFBF8] px-4 py-2 text-xs font-semibold text-[#043927] hover:bg-[#EBF0EC]"
          >
            <FeedText k="partnersFlow.manageEventPartners" />
          </Link>
        )}
      </div>

      {partners.length > 0 ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {partners.map((partner) => (
              <li
                key={partner.id}
                className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-3.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <MediaImage
                    src={partner.promoter_logo || undefined}
                    alt=""
                    className="size-10 shrink-0 rounded-xl border border-[rgba(4,57,39,0.12)] bg-white object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#0C1712]">
                      {partner.promoter_name}
                    </p>
                    <p className="inline-flex items-center gap-1 text-xs font-medium text-[#043927]">
                      <ShieldCheck className="size-3.5 shrink-0 text-[#059669]" aria-hidden="true" />
                      <span><LocalizedPartnerRole role={partner.promoter_type} /></span>
                    </p>
                  </div>
                </div>
                {partner.organization_id && (
                  <Link
                    href={`/org/${partner.organization_id}`}
                    className="inline-flex min-h-11 shrink-0 items-center px-2 text-xs font-semibold text-[#043927] underline"
                  >
                    <FeedText k="partnersFlow.viewPartner" />
                  </Link>
                )}
              </li>
            ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-4 text-sm text-[#4B5E54]">
          <FeedText k="partnersFlow.noConfirmedPartners" />
        </p>
      )}
    </section>
  );
}
