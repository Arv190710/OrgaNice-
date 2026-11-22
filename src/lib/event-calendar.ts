import type { VisibleEvent } from './events';

// TEXT values must not be able to inject additional calendar properties.
function escapeText(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
}

function foldLine(value: string) {
  const lines: string[] = [];
  let line = '';
  let bytes = 0;
  for (const character of value) {
    const length = new TextEncoder().encode(character).length;
    if (bytes + length > 75) { lines.push(line); line = ' '; bytes = 1; }
    line += character; bytes += length;
  }
  lines.push(line);
  return lines.join('\r\n');
}

type CalendarEvent = Pick<VisibleEvent, 'id'|'title'|'description'|'event_date'|'event_time'|'location'> & Partial<Pick<VisibleEvent,'revision'|'cancelled_at'|'cancellation_reason'>>;
export function eventToCalendar(event: CalendarEvent, generatedAt: Date) {
  const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  // Published events use Jakarta time. Legacy events without a valid time are
  // exported as all-day entries instead of inventing a start time or duration.
  const time = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(event.event_time);
  const start = time ? `DTSTART:${stamp(new Date(`${event.event_date}T${time[1]}:${time[2]}:00+07:00`))}`
    : `DTSTART;VALUE=DATE:${event.event_date.replaceAll('-', '')}`;
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Organice//Events//EN', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT', `UID:${event.id}@organice`, `DTSTAMP:${stamp(generatedAt)}`, start,
    `SEQUENCE:${Math.max(0,(event.revision||1)-1)}`,`STATUS:${event.cancelled_at?'CANCELLED':'CONFIRMED'}`,
    `SUMMARY:${escapeText(event.title)}`, `DESCRIPTION:${escapeText(event.description)}`,
    `LOCATION:${escapeText(event.location)}`, 'END:VEVENT', 'END:VCALENDAR',
  ].map(foldLine).join('\r\n') + '\r\n';
}
