import type { DayForecast, HourForecast, Weather } from '../shared/api.ts';
import { localDate } from './local-time.ts';

const MINUTE = 60_000;
const OLD_AFTER = 60 * MINUTE;
const UNAVAILABLE_AFTER = 6 * 60 * MINUTE;
const NOT_UPDATING_AFTER = 5 * MINUTE;

export interface WeatherView {
  current: Weather['current'];
  today: DayForecast;
  /** The forecast by date, which can include days that have passed. */
  days: DayForecast[];
  /** The forecast by hour, which can include hours that have passed. */
  hours: HourForecast[];
  /** When the weather was retrieved, given only once it is old enough to mention. */
  oldSince: number | null;
}

/** What to show for the weather now, or null when there is nothing worth showing. */
export function viewWeather(
  weather: Weather | null,
  now: number,
  timeZone: string,
): WeatherView | null {
  if (!weather) return null;
  const fetchedAt = Date.parse(weather.fetchedAt);
  const age = now - fetchedAt;
  if (age > UNAVAILABLE_AFTER) return null;

  // Matching by date, not position, keeps yesterday off the screen after midnight.
  const date = localDate(now, timeZone);
  const today = weather.days.find((day) => day.date === date);
  if (!today) return null;
  return {
    current: weather.current,
    today,
    days: weather.days,
    hours: weather.hours,
    oldSince: age > OLD_AFTER ? fetchedAt : null,
  };
}

const HOUR = 60 * MINUTE;

/** Every other hour of the next 12, starting with the first full one. */
export function comingHours(hours: HourForecast[], now: number): HourForecast[] {
  const first = hours.find(({ time }) => Date.parse(time) > now);
  if (!first) return [];
  const last = Date.parse(first.time) + 10 * HOUR;
  return hours.filter(({ time }) => {
    const since = Date.parse(time) - Date.parse(first.time);
    return since >= 0 && Date.parse(time) <= last && since % (2 * HOUR) === 0;
  });
}

export function isNotUpdating(lastUpdate: number, now: number): boolean {
  return now - lastUpdate >= NOT_UPDATING_AFTER;
}
