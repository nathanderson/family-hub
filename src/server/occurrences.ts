import { createHash } from 'node:crypto';
import type { CalendarEvent } from '../shared/api.ts';

export interface Occurrence extends Omit<CalendarEvent, 'id' | 'calendar' | 'people'> {
  /** The same for one occurrence of one event on every calendar that contains it. */
  key: string;
}

export interface CombinedEvent {
  event: Omit<CalendarEvent, 'people'>;
  /** The position of every calendar that has it, starting with the event's own. */
  calendars: number[];
}

/**
 * Joins the calendars, given in the configuration's order. An invitation that is on several is
 * kept once, from the first.
 */
export function combineEvents(calendars: readonly Occurrence[][]): CombinedEvent[] {
  const events = new Map<string, CombinedEvent>();
  for (const [calendar, occurrences] of calendars.entries()) {
    for (const { key, ...event } of occurrences) {
      // Hashed, because an event's identifier can contain an email address.
      const id = createHash('sha256').update(key).digest('hex').slice(0, 16);
      const known = events.get(id);
      if (!known) events.set(id, { event: { id, calendar, ...event }, calendars: [calendar] });
      else if (!known.calendars.includes(calendar)) known.calendars.push(calendar);
    }
  }
  return [...events.values()];
}
