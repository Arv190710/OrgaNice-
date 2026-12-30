import { FeedText } from '@/components/feed/FeedText';

export default function LoadingState() {
  return (
    <div role="status" className="max-w-5xl mx-auto p-6 space-y-4">
      <p className="text-sm text-slate-600">
        <FeedText k="systemPages.loadingCommunity" />
      </p>
      <div className="h-24 bg-slate-200/60 rounded-xl" />
      <div className="h-48 bg-slate-200/60 rounded-xl" />
    </div>
  );
}
