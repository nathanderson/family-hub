import type { DayForecast, Weather } from '../shared/api.ts';
import { localDate } from './local-time.ts';

const MINUTE = 60_000;
const OLD_AFTER = 60 * MINUTE;
const UNAVAILABLE_AFTER = 6 * 60 * MINUTE;
const NOT_UPDATING_AFTER = 5 * MINUTE;
const FORECAST_DAYS = 4;

export interface WeatherView {
  current: Weather['current'];
  today: DayForecast;
  next: DayForecast[];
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
    next: weather.days.filter((day) => day.date > date).slice(0, FORECAST_DAYS),
    oldSince: age > OLD_AFTER ? fetchedAt : null,
  };
}

export function isNotUpdating(lastUpdate: number, now: number): boolean {
  return now - lastUpdate >= NOT_UPDATING_AFTER;
}
