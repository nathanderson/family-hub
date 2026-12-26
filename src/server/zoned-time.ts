/** Conversions between instants and wall-clock times in named time zones. */

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let found = formatters.get(timeZone);
  if (!found) {
    found = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    formatters.set(timeZone, found);
  }
  return found;
}

/**
 * The wall-clock time at an instant. Wall-clock times are written as the milliseconds of the same
 * clock reading in UTC, which makes them simple to add to and compare.
 */
export function wallTime(instant: number, timeZone: string): number {
  const parts = Object.fromEntries(
    formatter(timeZone)
      .formatToParts(instant)
      .map(({ type, value }) => [type, Number(value)]),
  ) as Record<'year' | 'month' | 'day' | 'hour' | 'minute' | 'second', number>;
  return Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
}

const DAY = 24 * 60 * 60_000;

/**
 * The instant of a wall-clock time. When clocks go back, a repeated time means the first of the
 * two. When they go forward, a skipped time is read with the offset from before the change.
 */
export function instantOf(wall: number, timeZone: string): number {
  const offsetAt = (instant: number) => wallTime(instant, timeZone) - instant;
  const before = wall - offsetAt(wall - DAY);
  const after = wall - offsetAt(wall + DAY);
  const matches = (instant: number) => wallTime(instant, timeZone) === wall;
  return !matches(before) && matches(after) ? after : before;
}

export function isNamedZone(name: string): boolean {
  try {
    formatter(name);
    return true;
  } catch {
    return false;
  }
}
