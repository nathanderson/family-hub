import ICAL from 'ical.js';
import { CALENDAR_DAYS } from '../shared/api.ts';
import { LONGEST_CALENDAR_NAME } from '../shared/calendars.ts';
import type { Occurrence } from './occurrences.ts';
import { instantOf, isNamedZone, wallTime } from './zoned-time.ts';

const DAY = 24 * 60 * 60_000;
const TIMEOUT_MS = 20_000;
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_TEXT = 200;
/** Far more than any real event repeats, and few enough to give up on a broken rule quickly. */
const MAX_STEPS = 20_000;

export type FeedProblem = 'no answer' | 'refused' | 'not a calendar' | 'too large';

/** Why a calendar could not be read. The message is for the log, and never holds the address. */
export class FeedError extends Error {
  readonly problem: FeedProblem;
  constructor(problem: FeedProblem, message: string) {
    super(message);
    this.problem = problem;
  }
}

/** A time zone, whether named or defined by the feed. Wall times are as in zoned-time.ts. */
interface Zone {
  id: string;
  toInstant(wall: number): number;
  toWall(instant: number): number;
}

const namedZone = (name: string): Zone => ({
  id: name,
  toInstant: (wall) => instantOf(wall, name),
  toWall: (instant) => wallTime(instant, name),
});
const UTC: Zone = { id: 'UTC', toInstant: (wall) => wall, toWall: (instant) => instant };

const wallOf = (time: ICAL.Time) =>
  Date.UTC(time.year, time.month - 1, time.day, time.hour, time.minute, time.second);

const timeOf = (wall: number, isDate: boolean, zone: ICAL.Timezone) => {
  const date = new Date(wall);
  return new ICAL.Time(
    {
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
      hour: date.getUTCHours(),
      minute: date.getUTCMinutes(),
      second: date.getUTCSeconds(),
      isDate,
    },
    zone,
  );
};

function definedZone(id: string, component: ICAL.Component): Zone {
  const zone = new ICAL.Timezone({ component, tzid: id });
  return {
    id: `defined:${id}`,
    toInstant: (wall) => timeOf(wall, false, zone).toUnixTime() * 1000,
    toWall: (instant) =>
      wallOf(timeOf(instant, false, ICAL.Timezone.utcTimezone).convertToZone(zone)),
  };
}

const parse = (block: string) => new ICAL.Component(ICAL.parse(block) as unknown[]);

/** The feed's blocks of one kind. Taking them one by one keeps a bad event from spoiling the rest. */
function blocks(text: string, kind: string): string[] {
  return text.match(new RegExp(`^BEGIN:${kind}[ \\t]*$[^]*?^END:${kind}[ \\t]*$`, 'gim')) ?? [];
}

function definedZones(text: string): Map<string, Zone> {
  const zones = new Map<string, Zone>();
  for (const block of blocks(text, 'VTIMEZONE')) {
    try {
      const component = parse(block);
      const id = component.getFirstPropertyValue('tzid');
      // Without rules a definition says nothing, and the zone's name may still be known.
      if (typeof id === 'string' && component.getAllSubcomponents().length > 0) {
        zones.set(id, definedZone(id, component));
      }
    } catch {
      // The zone's name may still be known.
    }
  }
  return zones;
}

/** One moment in an event, kept as wall-clock time so that repeats stay at the same hour. */
interface Moment {
  wall: number;
  isDate: boolean;
  zone: Zone;
}

type ZoneFor = (tzid: string | undefined) => Zone;

function moments(property: ICAL.Property, zoneFor: ZoneFor): Moment[] {
  const tzid = property.getParameter('tzid') as string | undefined;
  return property.getValues().map((value: unknown) => {
    const time = value instanceof ICAL.Period ? value.start : value;
    if (!(time instanceof ICAL.Time)) throw new Error('not a time');
    const wall = wallOf(time);
    if (Number.isNaN(wall)) throw new Error('not a time');
    const isUtc = time.zone === ICAL.Timezone.utcTimezone;
    return { wall, isDate: time.isDate, zone: isUtc ? UTC : zoneFor(tzid) };
  });
}

const dateText = (wall: number) => new Date(wall).toISOString().slice(0, 10);

const instant = ({ wall, zone }: Moment) => zone.toInstant(wall);

const stamp = (moment: Moment) =>
  moment.isDate ? dateText(moment.wall) : new Date(instant(moment)).toISOString();

function text(component: ICAL.Component, name: string): string {
  const value = component.getFirstPropertyValue(name);
  const line = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
  return line.length > MAX_TEXT ? `${line.slice(0, MAX_TEXT)}…` : line;
}

interface ParsedEvent {
  uid: string;
  component: ICAL.Component;
  start: Moment;
  end: Moment;
  /** For a changed occurrence of a repeating event, when it would have been. */
  replaces: Moment | undefined;
}

function parseEvent(block: string, zoneFor: ZoneFor): ParsedEvent {
  const component = parse(block);
  const first = (name: string) => {
    const property = component.getFirstProperty(name);
    return property ? moments(property, zoneFor)[0] : undefined;
  };
  const start = first('dtstart');
  if (!start) throw new Error('no start');
  let end = first('dtend');
  if (!end) {
    const duration = component.getFirstPropertyValue('duration');
    const length =
      duration instanceof ICAL.Duration ? duration.toSeconds() * 1000 : start.isDate ? DAY : 0;
    end = { ...start, wall: start.wall + length };
  }
  if (end.isDate !== start.isDate) throw new Error('mismatched end');
  // Some feeds end an all-day event on the day it starts, which would make it cover no days.
  if (start.isDate && end.wall <= start.wall) end = { ...start, wall: start.wall + DAY };
  const uid = String(component.getFirstPropertyValue('uid') ?? `${stamp(start)} ${text(component, 'summary')}`);
  return { uid, component, start, end, replaces: first('recurrence-id') };
}

/** The wall-clock starts of a repeating event, in no particular order, up to a limit. */
function repeats({ component, start }: ParsedEvent, zoneFor: ZoneFor, from: number, until: number) {
  const starts = new Set([start.wall]);
  for (const property of component.getAllProperties('rdate')) {
    for (const moment of moments(property, zoneFor)) {
      starts.add(moment.isDate ? moment.wall : start.zone.toWall(instant(moment)));
    }
  }
  for (const rule of component.getAllProperties('rrule')) {
    const recur = (rule.getFirstValue() as ICAL.Recur).clone();
    if (recur.until && !recur.until.isDate && recur.until.zone === ICAL.Timezone.utcTimezone) {
      // Everything below is in wall-clock time, so the end of the rule must be too.
      const last = start.zone.toWall(wallOf(recur.until));
      recur.until = timeOf(last, false, ICAL.Timezone.localTimezone);
    }
    let first = start.wall;
    const period = recur.freq === 'DAILY' ? DAY : recur.freq === 'WEEKLY' ? 7 * DAY : null;
    if (period && !recur.count && first < from) {
      // Skips the years before the days we need, in whole steps so that the pattern is unchanged.
      const step = period * recur.interval;
      first += Math.floor((from - first) / step) * step;
    }
    const iterator = recur.iterator(timeOf(first, start.isDate, ICAL.Timezone.localTimezone));
    for (let steps = 0, next = iterator.next(); next; next = iterator.next()) {
      if (++steps > MAX_STEPS) throw new Error('repeats too often');
      const wall = wallOf(next);
      if (wall > until) break;
      starts.add(wall);
    }
  }
  return starts;
}

export interface FeedEvents {
  /** What the calendar calls itself, if that can be shown. */
  name: string | null;
  occurrences: Occurrence[];
  /** How many of the feed's events could not be understood. */
  unreadable: number;
}

/** Main Google calendars can be named after their account, which is nobody else's business. */
const HAS_EMAIL = /\S@\S/;

function feedName(feed: string): string | null {
  const line = (name: string, text: string) =>
    new RegExp(`^${name}(?:;[^:\\n]*)?:(.*(?:\\n[ \\t].*)*)`, 'im').exec(text)?.[1];
  // Other parts of a feed can have a NAME too, so only the lines before them count.
  const header = /^BEGIN:VCALENDAR[^]*?(?=^(?:BEGIN|END):(?!VCALENDAR))/im.exec(feed)?.[0] ?? feed;
  const name = (line('X-WR-CALNAME', feed) ?? line('NAME', header) ?? '')
    .replace(/\n[ \t]/g, '')
    .replace(/\\([nN,;\\])/g, (_, escaped: string) => (/n/i.test(escaped) ? ' ' : escaped))
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim();
  if (!name || HAS_EMAIL.test(name)) return null;
  // Without half of a character that takes two places.
  return name.slice(0, LONGEST_CALENDAR_NAME).replace(/[\uD800-\uDBFF]$/, '').trim();
}

/** Every occurrence that touches the days from today on, in the household's time zone. */
export function readFeed(feed: string, timeZone: string, now: number): FeedEvents {
  if (!/^BEGIN:VCALENDAR/im.test(feed)) {
    throw new FeedError('not a calendar', 'the address did not return a calendar');
  }
  const household = namedZone(timeZone);
  const zones = definedZones(feed);
  const feedZone = /^X-WR-TIMEZONE:(.+)$/im.exec(feed)?.[1]?.trim();
  const zoneFor: ZoneFor = (tzid) => {
    if (!tzid) return household;
    const defined = zones.get(tzid);
    if (defined) return defined;
    const name = [tzid, feedZone].find((zone) => zone && isNamedZone(zone));
    return name ? namedZone(name) : household;
  };

  const today = Math.floor(wallTime(now, timeZone) / DAY) * DAY;
  const firstDate = dateText(today);
  const endDate = dateText(today + CALENDAR_DAYS * DAY);
  const first = instantOf(today, timeZone);
  const end = instantOf(today + CALENDAR_DAYS * DAY, timeZone);

  let unreadable = 0;
  const events: ParsedEvent[] = [];
  const replaced = new Set<string>();
  for (const block of blocks(feed, 'VEVENT')) {
    try {
      const event = parseEvent(block, zoneFor);
      events.push(event);
      if (event.replaces) replaced.add(`${event.uid} ${stamp(event.replaces)}`);
    } catch {
      unreadable++;
    }
  }

  const occurrences = new Map<string, Occurrence>();
  for (const event of events) {
    try {
      if (String(event.component.getFirstPropertyValue('status')).toUpperCase() === 'CANCELLED') {
        continue;
      }
      const { start } = event;
      const sameZone = event.end.zone.id === start.zone.id;
      const wallLength = event.end.wall - start.wall;
      const length = start.isDate ? wallLength : instant(event.end) - instant(start);
      // A day of slack on both sides covers the difference between any two time zones.
      const from = today - Math.max(length, wallLength, 0) - 2 * DAY;
      const until = today + (CALENDAR_DAYS + 2) * DAY;

      const removed = new Set<string>();
      for (const property of event.component.getAllProperties('exdate')) {
        for (const moment of moments(property, zoneFor)) removed.add(stamp(moment));
      }

      const starts = event.replaces ? [start.wall] : repeats(event, zoneFor, from, until);
      for (const wall of starts) {
        if (wall < from || wall > until) continue;
        const begins = { ...start, wall };
        // Some feeds give only the date of the occurrence that was removed or changed.
        const names = [stamp(begins), dateText(wall)];
        if (
          !event.replaces &&
          names.some((name) => removed.has(name) || replaced.has(`${event.uid} ${name}`))
        ) {
          continue;
        }
        let startsAt = stamp(begins);
        let endsAt: string;
        if (start.isDate) {
          endsAt = dateText(wall + length);
          if (startsAt >= endDate || endsAt <= firstDate) continue;
        } else {
          const startInstant = instant(begins);
          // Within one time zone the end keeps its hour too, even across a clock change.
          const endInstant = Math.max(
            startInstant,
            sameZone ? start.zone.toInstant(wall + wallLength) : startInstant + length,
          );
          if (startInstant >= end || endInstant < first) continue;
          if (endInstant === first && startInstant < first) continue;
          startsAt = new Date(startInstant).toISOString();
          endsAt = new Date(endInstant).toISOString();
        }
        const key = `${event.uid} ${event.replaces ? stamp(event.replaces) : startsAt}`;
        occurrences.set(key, {
          key,
          title: text(event.component, 'summary') || 'Untitled event',
          place: text(event.component, 'location') || null,
          allDay: start.isDate,
          start: startsAt,
          end: endsAt,
        });
      }
    } catch {
      unreadable++;
    }
  }
  return { name: feedName(feed), occurrences: [...occurrences.values()], unreadable };
}

async function readBody(response: Response): Promise<string> {
  const decoder = new TextDecoder();
  let size = 0;
  let body = '';
  for await (const chunk of response.body ?? []) {
    size += chunk.byteLength;
    if (size > MAX_BYTES) {
      throw new FeedError('too large', 'the calendar is larger than 10 MB');
    }
    body += decoder.decode(chunk, { stream: true });
  }
  return body + decoder.decode();
}

/** Describes a failed request without quoting the address, which built-in messages can do. */
function requestProblem(error: unknown): FeedError {
  if ((error as Error).name === 'TimeoutError') {
    return new FeedError('no answer', `no answer within ${TIMEOUT_MS / 1000} seconds`);
  }
  const code = ((error as Error).cause as { code?: unknown } | undefined)?.code;
  const reason = typeof code === 'string' ? ` (${code})` : '';
  return new FeedError('no answer', `the request failed${reason}`);
}

export async function fetchOccurrences(
  url: string,
  timeZone: string,
  fetcher = fetch,
): Promise<FeedEvents> {
  let response: Response;
  try {
    response = await fetcher(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (error) {
    throw requestProblem(error);
  }
  if (!response.ok) {
    await response.body?.cancel();
    throw new FeedError('refused', `the address answered ${response.status}`);
  }
  let body: string;
  try {
    body = await readBody(response);
  } catch (error) {
    throw error instanceof FeedError ? error : requestProblem(error);
  }
  return readFeed(body.replace(/\r\n?/g, '\n'), timeZone, Date.now());
}
