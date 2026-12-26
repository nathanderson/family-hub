import type { HubState, Weather } from '../shared/api.ts';

/** 10:42 AM on Friday, December 25 in New York, as on the designed screens. */
export const NOW = Date.parse('2026-12-25T15:42:00Z');
export const minutes = (count: number) => count * 60_000;

const day = (
  date: string,
  condition: Weather['current']['condition'],
  high: number,
  low: number,
  precipitationChance: number | null,
) => ({ date, condition, high, low, precipitationChance });

export function sampleState(changes: Partial<HubState> = {}): HubState {
  return {
    version: 'v1',
    settings: {
      locationName: 'Home',
      timeZone: 'America/New_York',
      temperatureUnit: 'fahrenheit',
      clockFormat: '12h',
    },
    weather: sampleWeather(),
    ...changes,
  };
}

export function sampleWeather(changes: Partial<Weather> = {}): Weather {
  return {
    fetchedAt: new Date(NOW - minutes(2)).toISOString(),
    current: { temperature: 47.6, condition: 'partly', isDay: true },
    days: [
      day('2026-12-25', 'partly', 54.1, 36.9, 10),
      day('2026-12-26', 'cloudy', 51.2, 39.4, 20),
      day('2026-12-27', 'rain', 47, 38, 85),
      day('2026-12-28', 'partly', 51.8, 33.7, 5),
      day('2026-12-29', 'clear', 56.3, 36.1, 0),
      day('2026-12-30', 'snow', 38.9, 28.4, null),
    ],
    ...changes,
  };
}
