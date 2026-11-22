import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="max-w-lg mx-auto px-6 py-16 space-y-4">
      <p className="text-sm font-semibold text-emerald-800">OrgaNice · 404</p>
      <h1 className="text-2xl font-bold text-slate-900">Page not found</h1>
      <p className="text-sm text-slate-600">This link may have changed. Find an upcoming event or return to your community.</p>
      <div className="flex gap-3 flex-wrap"><Link href="/events" className="min-h-11 px-4 py-2 rounded-lg bg-emerald-950 text-white hover:bg-emerald-900">Explore events</Link><Link href="/feed" className="min-h-11 px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-100">Back to feed</Link></div>
    </div>
  );
}
