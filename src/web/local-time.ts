import type { ClockFormat } from '../shared/api.ts';

// Creating a formatter is slow enough to matter when the clock redraws every second for months.
const formatters = new Map<string, Intl.DateTimeFormat>();

function format(timeZone: string, options: Intl.DateTimeFormatOptions, time: number) {
  const key = timeZone + JSON.stringify(options);
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', { ...options, timeZone });
    formatters.set(key, formatter);
  }
  return Object.fromEntries(formatter.formatToParts(time).map((part) => [part.type, part.value]));
}

export interface ClockTime {
  time: string;
  /** AM or PM, for 12-hour clocks. */
  period?: string | undefined;
}

export function clockTime(time: number, timeZone: string, clockFormat: ClockFormat): ClockTime {
  const parts = format(
    timeZone,
    clockFormat === '12h'
      ? { hour: 'numeric', minute: '2-digit', hourCycle: 'h12' }
      : { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' },
    time,
  );
  return { time: `${parts.hour}:${parts.minute}`, period: parts.dayPeriod };
}

/** The time as a phrase, such as "9:15 AM". */
export function timeText(time: number, timeZone: string, clockFormat: ClockFormat): string {
  const { time: digits, period } = clockTime(time, timeZone, clockFormat);
  return period ? `${digits} ${period}` : digits;
}

/** A full hour, such as "3 PM", or "15:00" on a 24-hour clock. */
export function hourText(time: number, timeZone: string, clockFormat: ClockFormat): string {
  return timeText(time, timeZone, clockFormat).replace(/:00 /, ' ');
}

/** The date in full, such as "Friday, December 25". */
export function dateText(time: number, timeZone: string): string {
  const { weekday, month, day } = format(
    timeZone,
    { weekday: 'long', month: 'long', day: 'numeric' },
    time,
  );
  return `${weekday}, ${month} ${day}`;
}

/** The calendar date as YYYY-MM-DD. */
export function localDate(time: number, timeZone: string): string {
  const { year, month, day } = format(
    timeZone,
    { year: 'numeric', month: '2-digit', day: '2-digit' },
    time,
  );
  return `${year}-${month}-${day}`;
}

export function localHour(time: number, timeZone: string): number {
  return Number(format(timeZone, { hour: '2-digit', hourCycle: 'h23' }, time).hour);
}

/** The weekday of a YYYY-MM-DD date, such as "Friday" or "Fri". */
export function weekdayOf(date: string, length: 'long' | 'short' = 'long'): string {
  return format('UTC', { weekday: length }, Date.parse(date)).weekday ?? '';
}

/** A YYYY-MM-DD date without its year, such as "Dec 25". */
export function shortDate(date: string): string {
  const { month, day } = format('UTC', { month: 'short', day: 'numeric' }, Date.parse(date));
  return `${month} ${day}`;
}

/** A YYYY-MM-DD date without its year, such as "December 25". */
export function longDate(date: string): string {
  const { month, day } = format('UTC', { month: 'long', day: 'numeric' }, Date.parse(date));
  return `${month} ${day}`;
}
