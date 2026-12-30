'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Globe,
  MapPin,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { VisibleEvent } from '@/lib/events';
import { eventCategoryLabels, type EventCategory } from '@/lib/event-categories';

type CalendarMode = 'MONTH' | 'WEEK';

function isoDay(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getJakartaTodayIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function parseIsoDateUtc(iso: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return new Date();
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

function formatReadableDate(iso: string): string {
  const dt = parseIsoDateUtc(iso);
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function EventAgendaCalendar({ events }: { events: VisibleEvent[] }) {
  const todayIso = useMemo(() => getJakartaTodayIso(), []);

  const initialAnchor = useMemo(() => {
    const upcoming = events
      .filter((e) => !e.cancelled_at && e.event_date >= todayIso)
      .sort((a, b) => a.event_date.localeCompare(b.event_date));
    return upcoming[0]?.event_date || events[0]?.event_date || todayIso;
  }, [events, todayIso]);

  const [mode, setMode] = useState<CalendarMode>('MONTH');
  const [selectedDay, setSelectedDay] = useState<string>(initialAnchor);
  const [cursorDate, setCursorDate] = useState<{ year: number; month: number }>(() => {
    const d = parseIsoDateUtc(initialAnchor);
    return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
  });

  const eventsByDay = useMemo(() => {
    const map = new Map<string, VisibleEvent[]>();
    const sorted = [...events].sort(
      (a, b) => a.event_date.localeCompare(b.event_date) || a.event_time.localeCompare(b.event_time)
    );
    for (const event of sorted) {
      const list = map.get(event.event_date) || [];
      list.push(event);
      map.set(event.event_date, list);
    }
    return map;
  }, [events]);

  const monthTitle = useMemo(() => {
    const d = new Date(Date.UTC(cursorDate.year, cursorDate.month, 1));
    return new Intl.DateTimeFormat('en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(d);
  }, [cursorDate]);

  const monthCells = useMemo(() => {
    const firstOfMonth = new Date(Date.UTC(cursorDate.year, cursorDate.month, 1));
    const daysInMonth = new Date(Date.UTC(cursorDate.year, cursorDate.month + 1, 0)).getUTCDate();
    // Monday = 0 ... Sunday = 6
    const startOffset = (firstOfMonth.getUTCDay() + 6) % 7;
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

    const cells: Array<{ iso: string; dayNumber: number; inMonth: boolean }> = [];
    for (let i = 0; i < totalCells; i++) {
      const d = new Date(Date.UTC(cursorDate.year, cursorDate.month, 1 - startOffset + i));
      const y = d.getUTCFullYear();
      const m = d.getUTCMonth();
      const day = d.getUTCDate();
      cells.push({
        iso: isoDay(y, m, day),
        dayNumber: day,
        inMonth: m === cursorDate.month && y === cursorDate.year,
      });
    }
    return cells;
  }, [cursorDate]);

  const weekDays = useMemo(() => {
    const anchor = parseIsoDateUtc(selectedDay);
    const offsetFromMon = (anchor.getUTCDay() + 6) % 7;
    const result: Array<{ iso: string; label: string }> = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(
        Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), anchor.getUTCDate() - offsetFromMon + i)
      );
      const iso = isoDay(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
      const label = new Intl.DateTimeFormat('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      }).format(d);
      result.push({ iso, label });
    }
    return result;
  }, [selectedDay]);

  const selectedDayEvents = eventsByDay.get(selectedDay) || [];

  function shiftMonth(delta: number) {
    const next = new Date(Date.UTC(cursorDate.year, cursorDate.month + delta, 1));
    setCursorDate({ year: next.getUTCFullYear(), month: next.getUTCMonth() });
  }

  function shiftWeek(deltaDays: number) {
    const anchor = parseIsoDateUtc(selectedDay);
    const next = new Date(
      Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), anchor.getUTCDate() + deltaDays)
    );
    const nextIso = isoDay(next.getUTCFullYear(), next.getUTCMonth(), next.getUTCDate());
    setSelectedDay(nextIso);
    setCursorDate({ year: next.getUTCFullYear(), month: next.getUTCMonth() });
  }

  function jumpToday() {
    const d = parseIsoDateUtc(todayIso);
    setSelectedDay(todayIso);
    setCursorDate({ year: d.getUTCFullYear(), month: d.getUTCMonth() });
  }

  return (
    <section aria-labelledby="agenda-calendar-heading" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DFE7E0] bg-white p-4 shadow-[var(--shadow-card)] sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex size-10 items-center justify-center rounded-xl bg-[#EEF5F0] text-[#064E3B]">
            <CalendarDays className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 id="agenda-calendar-heading" className="text-lg font-bold text-[#0F1F18]">
              {mode === 'MONTH' ? monthTitle : `Week of ${weekDays[0]?.label}`}
            </h2>
            <p className="text-xs text-[#475B50]">
              {events.length} scheduled {events.length === 1 ? 'event' : 'events'} in current filter · WIB (UTC+7)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-1" role="group" aria-label="Calendar view mode">
            {(['MONTH', 'WEEK'] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
                className={`min-h-9 cursor-pointer rounded-lg px-3 text-xs font-semibold transition-colors ${
                  mode === m ? 'bg-[#064E3B] text-white' : 'text-[#475B50] hover:text-[#0F1F18]'
                }`}
              >
                {m === 'MONTH' ? 'Month grid' : 'Week agenda'}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              aria-label={mode === 'MONTH' ? 'Previous month' : 'Previous week'}
              onClick={() => (mode === 'MONTH' ? shiftMonth(-1) : shiftWeek(-7))}
              className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl border border-[#DFE7E0] bg-white text-[#0F1F18] hover:bg-[#EEF5F0]"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={jumpToday}
              className="min-h-11 cursor-pointer rounded-xl border border-[#DFE7E0] bg-white px-3 text-xs font-semibold text-[#064E3B] hover:bg-[#EEF5F0]"
            >
              Today
            </button>
            <button
              type="button"
              aria-label={mode === 'MONTH' ? 'Next month' : 'Next week'}
              onClick={() => (mode === 'MONTH' ? shiftMonth(1) : shiftWeek(7))}
              className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl border border-[#DFE7E0] bg-white text-[#0F1F18] hover:bg-[#EEF5F0]"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 lg:col-span-8">
          {mode === 'MONTH' ? (
            <div className="overflow-hidden rounded-2xl border border-[#DFE7E0] bg-white shadow-[var(--shadow-card)]">
              <div className="grid grid-cols-7 border-b border-[#DFE7E0] bg-[#F9FAF8]">
                {WEEKDAY_LABELS.map((day) => (
                  <div
                    key={day}
                    className="py-2.5 text-center text-xs font-bold uppercase tracking-wide text-[#475B50]"
                  >
                    {day}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {monthCells.map((cell) => {
                  const dayEvents = eventsByDay.get(cell.iso) || [];
                  const isSelected = cell.iso === selectedDay;
                  const isToday = cell.iso === todayIso;
                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      aria-pressed={isSelected}
                      aria-label={`${formatReadableDate(cell.iso)}, ${dayEvents.length} events`}
                      onClick={() => setSelectedDay(cell.iso)}
                      className={`flex min-h-[76px] cursor-pointer flex-col justify-between border-b border-r border-[#EDF2EE] p-1.5 text-left transition-colors sm:min-h-[98px] sm:p-2 ${
                        isSelected
                          ? 'bg-[#EEF5F0] ring-2 ring-inset ring-[#064E3B]'
                          : cell.inMonth
                            ? 'bg-white hover:bg-[#F9FAF8]'
                            : 'bg-[#FAFBF8] text-[#64748B]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`inline-flex size-6 items-center justify-center rounded-full text-xs font-bold ${
                            isToday
                              ? 'bg-[#064E3B] text-white'
                              : cell.inMonth
                                ? 'text-[#0F1F18]'
                                : 'text-[#64748B]'
                          }`}
                        >
                          {cell.dayNumber}
                        </span>
                        {dayEvents.length > 0 && (
                          <span className="rounded-full bg-[#ECFDF5] px-1.5 py-0.5 text-[10px] font-bold text-[#064E3B]">
                            {dayEvents.length}
                          </span>
                        )}
                      </div>

                      <div className="mt-1 space-y-1">
                        {dayEvents.slice(0, 2).map((evt) => (
                          <span
                            key={evt.id}
                            className={`hidden truncate rounded px-1.5 py-0.5 text-[11px] font-medium sm:block ${
                              evt.cancelled_at
                                ? 'bg-amber-50 text-amber-950 line-through'
                                : 'bg-[#EEF5F0] text-[#064E3B]'
                            }`}
                          >
                            {evt.event_time.slice(0, 5)} {evt.title}
                          </span>
                        ))}
                        {dayEvents.length > 2 && (
                          <span className="hidden text-[10px] font-semibold text-[#475B50] sm:block">
                            +{dayEvents.length - 2} more
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {weekDays.map((day) => {
                const dayEvents = eventsByDay.get(day.iso) || [];
                const isSelected = day.iso === selectedDay;
                return (
                  <div
                    key={day.iso}
                    className={`rounded-2xl border bg-white p-4 transition-colors ${
                      isSelected ? 'border-[#064E3B] ring-1 ring-[#064E3B]' : 'border-[#DFE7E0]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedDay(day.iso)}
                        className="min-h-9 cursor-pointer text-left text-sm font-bold text-[#0F1F18] hover:text-[#064E3B]"
                      >
                        {day.label} {day.iso === todayIso ? '(Today)' : ''}
                      </button>
                      <span className="text-xs font-medium text-[#475B50]">
                        {dayEvents.length} {dayEvents.length === 1 ? 'event' : 'events'}
                      </span>
                    </div>
                    {dayEvents.length > 0 ? (
                      <ul className="mt-3 space-y-2">
                        {dayEvents.map((evt) => (
                          <li
                            key={evt.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EDF2EE] bg-[#F9FAF8] p-3"
                          >
                            <div className="min-w-0 flex-1">
                              <Link
                                href={`/events/${evt.id}`}
                                className="block truncate text-sm font-bold text-[#064E3B] hover:underline"
                              >
                                {evt.title}
                              </Link>
                              <p className="mt-0.5 text-xs text-[#475B50]">
                                {evt.event_time.slice(0, 5)} WIB · {evt.is_online ? 'Online' : evt.location} · {evt.organization_name}
                              </p>
                            </div>
                            <a
                              href={`/api/events/${evt.id}/calendar`}
                              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[#DFE7E0] bg-white px-2.5 text-xs font-semibold text-[#064E3B] hover:bg-[#EEF5F0]"
                            >
                              <Download className="size-3.5" aria-hidden="true" />
                              <span>.ics</span>
                            </a>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-xs text-[#475B50]">No events scheduled on this date.</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Day Schedule & Detail Drawer */}
        <aside
          aria-labelledby="selected-day-heading"
          className="min-w-0 space-y-4 rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] lg:col-span-4"
        >
          <div className="border-b border-[#EDF2EE] pb-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#047857]">
              Selected Agenda
            </p>
            <h3 id="selected-day-heading" className="mt-1 text-base font-bold text-[#0F1F18]">
              {formatReadableDate(selectedDay)}
            </h3>
          </div>

          {selectedDayEvents.length > 0 ? (
            <ul className="space-y-4">
              {selectedDayEvents.map((evt) => {
                const categoryLabel =
                  eventCategoryLabels[evt.category as EventCategory] || evt.category;
                const remaining = Math.max(0, evt.max_participants - evt.registered_count);
                return (
                  <li
                    key={evt.id}
                    className="space-y-2.5 rounded-xl border border-[#DFE7E0] bg-[#FAFBF8] p-4"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                      <span className="rounded bg-[#EEF5F0] px-2 py-0.5 text-[#064E3B]">
                        {categoryLabel}
                      </span>
                      <span className="rounded border border-[#DFE7E0] bg-white px-2 py-0.5 text-[#0F1F18]">
                        {evt.fee === 0 ? 'Free' : `Rp ${evt.fee.toLocaleString('id-ID')}`}
                      </span>
                      {evt.cancelled_at && (
                        <span className="rounded bg-amber-100 px-2 py-0.5 text-amber-950">
                          Cancelled
                        </span>
                      )}
                    </div>

                    <div>
                      <h4 className="text-sm font-bold text-[#0F1F18] [overflow-wrap:anywhere]">
                        <Link href={`/events/${evt.id}`} className="hover:text-[#064E3B] hover:underline">
                          {evt.title}
                        </Link>
                      </h4>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-[#064E3B]">
                        <span>{evt.organization_name}</span>
                        {evt.organizer_verified && (
                          <ShieldCheck className="size-3.5 text-[#059669]" aria-label="Verified organizer" />
                        )}
                      </p>
                    </div>

                    <dl className="space-y-1 text-xs text-[#475B50]">
                      <div className="flex items-center gap-1.5">
                        <Clock className="size-3.5 shrink-0 text-[#047857]" aria-hidden="true" />
                        <dt className="sr-only">Time</dt>
                        <dd>{evt.event_time} WIB</dd>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {evt.is_online ? (
                          <Globe className="size-3.5 shrink-0 text-[#047857]" aria-hidden="true" />
                        ) : (
                          <MapPin className="size-3.5 shrink-0 text-[#047857]" aria-hidden="true" />
                        )}
                        <dt className="sr-only">Location</dt>
                        <dd className="break-words">{evt.is_online ? `Online · ${evt.location}` : evt.location}</dd>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Users className="size-3.5 shrink-0 text-[#047857]" aria-hidden="true" />
                        <dt className="sr-only">Capacity</dt>
                        <dd>
                          {remaining} of {evt.max_participants} spots left
                        </dd>
                      </div>
                    </dl>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <Link
                        href={`/events/${evt.id}`}
                        className="inline-flex min-h-10 items-center rounded-lg bg-[#064E3B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#043927]"
                      >
                        View details
                      </Link>
                      <a
                        href={`/api/events/${evt.id}/calendar`}
                        className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-[#DFE7E0] bg-white px-3 py-1.5 text-xs font-semibold text-[#064E3B] hover:bg-[#EEF5F0]"
                      >
                        <Calendar className="size-3.5" aria-hidden="true" />
                        <span>Add to calendar</span>
                      </a>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="space-y-2 rounded-xl border border-dashed border-[#DFE7E0] bg-[#F9FAF8] p-4 text-xs text-[#475B50]">
              <p className="font-semibold text-[#0F1F18]">No events on this date</p>
              <p>Select another highlighted date on the calendar or clear filters to see upcoming schedules.</p>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
