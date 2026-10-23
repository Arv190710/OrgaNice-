import { EventItem, ReviewItem } from '@/lib/types';

export type { EventItem, ReviewItem };
export type Event = EventItem;
export type EventReview = ReviewItem;

export interface EventFilterOptions {
  category?: string;
  isOnline?: boolean;
  searchQuery?: string;
}

export class EventService {
  static filterEvents(events: EventItem[], options: EventFilterOptions): EventItem[] {
    return events.filter((evt) => {
      if (options.category && options.category !== 'Semua' && evt.category !== options.category) {
        return false;
      }
      if (options.isOnline !== undefined && evt.isOnline !== options.isOnline) {
        return false;
      }
      if (options.searchQuery) {
        const query = options.searchQuery.toLowerCase();
        return (
          evt.title.toLowerCase().includes(query) ||
          evt.description.toLowerCase().includes(query) ||
          evt.location.toLowerCase().includes(query)
        );
      }
      return true;
    });
  }

  static isRegistrationOpen(event: EventItem): boolean {
    const deadline = new Date(event.registrationDeadline).getTime();
    return Date.now() <= deadline;
  }
}
