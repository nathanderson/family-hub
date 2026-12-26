import type { Condition, DayForecast, Weather } from '../shared/api.ts';
import type { Config } from './config.ts';

const TIMEOUT_MS = 10_000;

const CODES: Record<Exclude<Condition, 'unknown'>, number[]> = {
  clear: [0, 1],
  partly: [2],
  cloudy: [3],
  fog: [45, 48],
  rain: [51, 53, 55, 61, 63, 65, 80, 81, 82],
  sleet: [56, 57, 66, 67],
  snow: [71, 73, 75, 77, 85, 86],
  storm: [95, 96, 97, 99],
};
const CONDITIONS = new Map(
  Object.entries(CODES).flatMap(([condition, codes]) =>
    codes.map((code) => [code, condition as Condition] as const),
  ),
);

/** Turns a WMO weather code into one of the conditions the display can draw. */
export function conditionFor(code: number): Condition {
  return CONDITIONS.get(code) ?? 'unknown';
}

export type Location = Pick<Config, 'latitude' | 'longitude' | 'timeZone' | 'temperatureUnit'>;

export function forecastUrl(location: Location): string {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.search = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    current: 'temperature_2m,weather_code,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
    // One more day than is displayed, so the forecast is still complete just after midnight.
    forecast_days: '6',
    temperature_unit: location.temperatureUnit,
    timezone: location.timeZone,
  }).toString();
  return url.href;
}

function fail(field: string): never {
  throw new Error(`Unexpected weather response: ${field}`);
}

function object(value: unknown, field: string): Record<string, unknown> {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : fail(field);
}

function number(value: unknown, field: string): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fail(field);
}

export function parseForecast(body: unknown, fetchedAt: Date): Weather {
  const root = object(body, 'body');
  const current = object(root.current, 'current');
  const daily = object(root.daily, 'daily');
  const dates = daily.time;
  if (!Array.isArray(dates) || dates.length === 0) fail('daily.time');

  const at = (field: string, index: number): unknown => {
    const values = daily[field];
    return Array.isArray(values) ? values[index] : fail(`daily.${field}`);
  };
  const days = dates.map((date: unknown, i): DayForecast => {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) fail('daily.time');
    const chance = at('precipitation_probability_max', i);
    return {
      date,
      condition: conditionFor(number(at('weather_code', i), 'daily.weather_code')),
      high: number(at('temperature_2m_max', i), 'daily.temperature_2m_max'),
      low: number(at('temperature_2m_min', i), 'daily.temperature_2m_min'),
      precipitationChance:
        chance === null ? null : number(chance, 'daily.precipitation_probability_max'),
    };
  });

  return {
    fetchedAt: fetchedAt.toISOString(),
    current: {
      temperature: number(current.temperature_2m, 'current.temperature_2m'),
      condition: conditionFor(number(current.weather_code, 'current.weather_code')),
      isDay: number(current.is_day, 'current.is_day') === 1,
    },
    days,
  };
}

/** Error messages never include the request address, because it holds the home's coordinates. */
export async function fetchWeather(location: Location, fetcher = fetch): Promise<Weather> {
  const response = await fetcher(forecastUrl(location), {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`The weather source answered ${response.status}`);
  return parseForecast(await response.json(), new Date());
}
