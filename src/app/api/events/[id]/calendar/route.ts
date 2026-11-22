import { NextResponse } from 'next/server';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVisibleEvent } from '@/lib/server/events';
import { eventToCalendar } from '@/lib/event-calendar';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!getPublicSupabaseConfig()) return NextResponse.json({ error: 'Live event discovery is not configured.' }, { status: 503 });
  try {
    const event = await getVisibleEvent((await params).id);
    if (!event) return NextResponse.json({ error: 'Event not found.' }, { status: 404, headers: { 'Cache-Control': 'private, no-store' } });
    return new Response(eventToCalendar(event, new Date()), { headers: {
      'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'attachment; filename="organice-event.ics"',
      'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
    } });
  } catch { return NextResponse.json({ error: 'The calendar could not be loaded. Please try again.' }, { status: 503, headers: { 'Cache-Control': 'private, no-store' } }); }
}
