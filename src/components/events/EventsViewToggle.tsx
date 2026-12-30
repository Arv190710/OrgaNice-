'use client';

import { useState, type ReactNode } from 'react';
import { CalendarDays, LayoutGrid } from 'lucide-react';
import type { VisibleEvent } from '@/lib/events';
import { EventAgendaCalendar } from './EventAgendaCalendar';

export function EventsViewToggle({
  initialView = 'list',
  calendarEvents,
  listContent,
}: {
  initialView?: 'list' | 'calendar';
  calendarEvents: VisibleEvent[];
  listContent: ReactNode;
}) {
  const [view, setView] = useState<'list' | 'calendar'>(initialView);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex rounded-xl border border-[#DFE7E0] bg-white p-1 shadow-[var(--shadow-card)]"
          role="group"
          aria-label="Events layout view"
        >
          <button
            type="button"
            aria-pressed={view === 'list'}
            onClick={() => setView('list')}
            className={`inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              view === 'list' ? 'bg-[#064E3B] text-white' : 'text-[#475B50] hover:text-[#0F1F18]'
            }`}
          >
            <LayoutGrid className="size-4" aria-hidden="true" />
            <span>List view</span>
          </button>
          <button
            type="button"
            aria-pressed={view === 'calendar'}
            onClick={() => setView('calendar')}
            className={`inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              view === 'calendar' ? 'bg-[#064E3B] text-white' : 'text-[#475B50] hover:text-[#0F1F18]'
            }`}
          >
            <CalendarDays className="size-4" aria-hidden="true" />
            <span>Calendar view</span>
          </button>
        </div>

        <p className="text-xs text-[#475B50]">
          {view === 'calendar'
            ? 'Browse monthly and weekly schedules with instant .ics export.'
            : 'Switch to Calendar view to browse by month or week.'}
        </p>
      </div>

      {view === 'calendar' ? <EventAgendaCalendar events={calendarEvents} /> : listContent}
    </div>
  );
}
