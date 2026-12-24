import Image from 'next/image';
import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="max-w-lg mx-auto px-6 py-16 space-y-4">
      <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[#043927]">
        <Image
          src="/images/landing/organice-logo.png"
          alt=""
          width={28}
          height={28}
          aria-hidden="true"
          className="size-7 shrink-0 object-contain [image-rendering:pixelated]"
        />
        <span>OrgaNice · 404</span>
      </Link>
      <h1 className="text-2xl font-bold text-slate-900">Page not found</h1>
      <p className="text-sm text-slate-600">
        This link may have changed. Find an upcoming event or return to your community.
      </p>
      <div className="flex gap-3 flex-wrap">
        <Link href="/events" className="inline-flex min-h-11 items-center px-4 py-2 rounded-lg bg-[#043927] text-white hover:bg-[#064E3B]">
          Explore events
        </Link>
        <Link href="/feed" className="inline-flex min-h-11 items-center px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100">
          Back to feed
        </Link>
      </div>
    </div>
  );
}
