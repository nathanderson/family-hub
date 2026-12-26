import { CALENDAR_DAYS, type Calendar, type CalendarEvent } from '../shared/api.ts';
import { clockTime, localDate } from './local-time.ts';

const DAY = 24 * 60 * 60_000;
const OUT_OF_DATE_AFTER = 2 * 60 * 60_000;

/** The YYYY-MM-DD date a number of days after another. */
export function addDays(date: string, count: number): string {
  return new Date(Date.parse(date) + count * DAY).toISOString().slice(0, 10);
}

const WEEK = 7;

/** The dates of the week that starts on a date. */
export function daysFrom(date: string): string[] {
  return Array.from({ length: WEEK }, (_, i) => addDays(date, i));
}

/** An event as it appears on one day. */
export interface DayEvent {
  event: CalendarEvent;
  /** When it starts and ends, if it does so on this day. With neither, it lasts all day. */
  start: number | null;
  end: number | null;
}

function onDay(event: CalendarEvent, date: string, timeZone: string): DayEvent | null {
  if (event.allDay) {
    return event.start <= date && date < event.end ? { event, start: null, end: null } : null;
  }
  const start = Date.parse(event.start);
  const end = Date.parse(event.end);
  const midnight = (time: number) => clockTime(time, timeZone, '24h').time === '00:00';
  const firstDate = localDate(start, timeZone);
  // An event that ends at midnight does not reach into the next day.
  const lastDate = localDate(Math.max(start, end - 1), timeZone);
  if (date < firstDate || date > lastDate) return null;

  const fromStartOfDay = firstDate < date || midnight(start);
  const toEndOfDay = lastDate > date || (end > start && midnight(end));
  if (fromStartOfDay && toEndOfDay) return { event, start: null, end: null };
  return {
    event,
    start: firstDate === date ? start : null,
    end: lastDate === date ? end : null,
  };
}

/** A day's events: those that last all day, then the others by start time. */
export function eventsOn(date: string, events: CalendarEvent[], timeZone: string): DayEvent[] {
  // Events under way since the day before have no start, and come before those that begin today.
  const order = ({ start, end }: DayEvent) => (start === null && end === null ? -1 : (start ?? 0));
  return events
    .map((event) => onDay(event, date, timeZone))
    .filter((found) => found !== null)
    .sort(
      (a, b) =>
        order(a) - order(b) ||
        a.event.calendar - b.event.calendar ||
        a.event.title.localeCompare(b.event.title),
    );
}

/** Today's events that have not ended. */
export function eventsLeft(now: number, events: CalendarEvent[], timeZone: string): DayEvent[] {
  return eventsOn(localDate(now, timeZone), events, timeZone).filter(
    ({ event }) => event.allDay || Date.parse(event.end) > now,
  );
}

/** The events to list when only some fit: those that have ended go first, then the latest. */
export function mostUseful(events: DayEvent[], count: number, now: number): DayEvent[] {
  const ended = ({ event }: DayEvent) => !event.allDay && Date.parse(event.end) <= now;
  const kept = [...events.filter((event) => !ended(event)), ...events.filter(ended).reverse()];
  const chosen = new Set(kept.slice(0, count));
  return events.filter((event) => chosen.has(event));
}

export interface OutOfDate {
  name: string;
  /** When it was last updated, or null if the hub has not retrieved it since it started. */
  since: number | null;
}

/** The calendars to name as out of date or unavailable. */
export function outOfDate(calendars: Calendar[], now: number): OutOfDate[] {
  return calendars
    .map(({ name, lastUpdated }) => ({ name, since: lastUpdated ? Date.parse(lastUpdated) : null }))
    .filter(({ since }) => since === null || now - since > OUT_OF_DATE_AFTER);
}

/** Whether every calendar's events reach this day. If not, an empty day may not really be empty. */
export function isCovered(date: string, calendars: Calendar[], timeZone: string): boolean {
  return calendars.every(
    ({ lastUpdated }) =>
      lastUpdated !== null &&
      date < addDays(localDate(Date.parse(lastUpdated), timeZone), CALENDAR_DAYS),
  );
}
