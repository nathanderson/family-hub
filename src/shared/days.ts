const DAY = 24 * 60 * 60_000;

/** The YYYY-MM-DD date a number of days after another. */
export function addDays(date: string, count: number): string {
  return new Date(Date.parse(date) + count * DAY).toISOString().slice(0, 10);
}

/** How many days one date is after another. */
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY);

const WEEK = 7;

/** The dates of the week that starts on a date. */
export function daysFrom(date: string): string[] {
  return Array.from({ length: WEEK }, (_, i) => addDays(date, i));
}
