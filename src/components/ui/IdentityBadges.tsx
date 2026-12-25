import Link from 'next/link';
import { CheckCircle2, Megaphone, ShieldCheck } from 'lucide-react';

export function PersonalVerifiedBadge({
  verified,
  showDescription = false,
  compact = false,
}: {
  verified?: boolean | null;
  showDescription?: boolean;
  compact?: boolean;
}) {
  if (!verified) return null;
  if (compact) {
    return (
      <span
        className="inline-flex items-center justify-center rounded-full p-0.5 text-[#059669]"
        title="Identity verified by a platform administrator based on submitted identity and affiliation evidence."
      >
        <CheckCircle2 className="size-4 shrink-0 text-[#059669]" aria-hidden="true" />
        <span className="sr-only">Identity verified</span>
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-900"
      title="Identity verified by a platform administrator based on submitted identity and affiliation evidence."
    >
      <CheckCircle2 className="size-3.5 shrink-0 text-[#059669]" aria-hidden="true" />
      <span>Identity verified</span>
      <span className="sr-only">
        (Platform administrator confirmed identity and affiliation evidence)
      </span>
      {showDescription && (
        <span className="sr-only">
          This badge confirms personal identity and affiliation review, separate from organization verification.
        </span>
      )}
    </span>
  );
}

export function PromoterOrgTag({
  isPromoter,
  organizationName,
  organizationSlug,
}: {
  isPromoter?: boolean | null;
  organizationName?: string | null;
  organizationSlug?: string | null;
}) {
  if (!isPromoter) return null;
  const label = organizationName ? `Promoter · ${organizationName}` : 'Promoter';
  if (organizationName && organizationSlug) {
    return (
      <Link
        href={`/org/${organizationSlug}`}
        className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-[#E5D3A3] bg-[#FFFBEB] px-2.5 py-0.5 text-xs font-semibold text-[#78350F] hover:bg-[#FEF3C7]"
      >
        <Megaphone className="size-3.5 shrink-0 text-[#78350F]" aria-hidden="true" />
        <span>{label}</span>
      </Link>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5D3A3] bg-[#FFFBEB] px-2.5 py-0.5 text-xs font-semibold text-[#78350F]">
      <Megaphone className="size-3.5 shrink-0 text-[#78350F]" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function OrganizationVerifiedBadge({ verified, compact = false }: { verified?: boolean; compact?: boolean }) {
  if (!verified) return null;
  if (compact) {
    return (
      <span
        className="inline-flex items-center justify-center rounded-full p-0.5 text-[#059669]"
        title="Verified organization representation"
      >
        <ShieldCheck className="size-3.5 shrink-0 text-[#059669]" aria-hidden="true" />
        <span className="sr-only">Verified organization representation</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-[#ECFDF5] px-2.5 py-0.5 text-xs font-semibold text-[#043927]">
      <ShieldCheck className="size-3.5 shrink-0 text-[#059669]" aria-hidden="true" />
      <span>Verified organization representation</span>
    </span>
  );
}
