import { NotificationPanel } from '@/components/layout/NotificationPanel';

export const metadata = { title: 'Notifications' };

export default function NotificationsPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <div><h1 className="text-2xl font-bold text-slate-900">Notifications</h1><p className="text-sm text-slate-600 mt-1">Connection requests, messages, event participation, and your community activity.</p></div>
      <NotificationPanel />
    </div>
  );
}
