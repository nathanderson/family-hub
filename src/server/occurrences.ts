import { createHash } from 'node:crypto';
import type { CalendarEvent } from '../shared/api.ts';

export interface Occurrence extends Omit<CalendarEvent, 'id' | 'calendar'> {
  /** The same for one occurrence of one event on every calendar that contains it. */
  key: string;
}

/**
 * Joins the calendars, given in the configuration's order. An invitation that is on several is
 * kept once, from the first.
 */
export function combineEvents(calendars: readonly Occurrence[][]): CalendarEvent[] {
  const events = new Map<string, CalendarEvent>();
  for (const [calendar, occurrences] of calendars.entries()) {
    for (const { key, ...event } of occurrences) {
      // Hashed, because an event's identifier can contain an email address.
      const id = createHash('sha256').update(key).digest('hex').slice(0, 16);
      if (!events.has(id)) events.set(id, { id, calendar, ...event });
    }
  }
  return [...events.values()];
}
