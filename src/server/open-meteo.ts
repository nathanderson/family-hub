import type { Condition, DayForecast, HourForecast, Weather } from '../shared/api.ts';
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
    current:
      'temperature_2m,weather_code,is_day,apparent_temperature,relative_humidity_2m,wind_speed_10m',
    daily:
      'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max',
    hourly: 'temperature_2m,weather_code,is_day,precipitation_probability',
    // One more day than is displayed, so the forecast is still complete just after midnight.
    forecast_days: '8',
    // The display shows the next 12, of a forecast that can be 6 hours old.
    forecast_hours: '24',
    temperature_unit: location.temperatureUnit,
    wind_speed_unit: location.temperatureUnit === 'fahrenheit' ? 'mph' : 'kmh',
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

/** For details that the weather can be shown without. */
const optional = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

/**
 * Reads the source's local times. They all have the offset that it gives with them, even those
 * after the clocks change.
 */
function timeReader(offsetSeconds: number | null) {
  return (value: unknown): string | null => {
    if (offsetSeconds === null || typeof value !== 'string') return null;
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
    const time = Date.parse(`${value}Z`) - offsetSeconds * 1000;
    return Number.isNaN(time) ? null : new Date(time).toISOString();
  };
}

/** The hours that can be read, which may be none. */
function parseHours(hourly: unknown, readTime: (value: unknown) => string | null): HourForecast[] {
  if (typeof hourly !== 'object' || hourly === null) return [];
  const list = (field: string): unknown[] => {
    const values = (hourly as Record<string, unknown>)[field];
    return Array.isArray(values) ? values : [];
  };
  const [temperatures, codes, isDay, chances] = [
    'temperature_2m',
    'weather_code',
    'is_day',
    'precipitation_probability',
  ].map(list) as [unknown[], unknown[], unknown[], unknown[]];
  return list('time').flatMap((value, i) => {
    const time = readTime(value);
    const temperature = optional(temperatures[i]);
    const code = optional(codes[i]);
    if (time === null || temperature === null || code === null) return [];
    return {
      time,
      condition: conditionFor(code),
      isDay: isDay[i] !== 0,
      temperature,
      precipitationChance: optional(chances[i]),
    };
  });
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
  const readTime = timeReader(optional(root.utc_offset_seconds));
  const detail = (field: string, index: number): unknown => {
    const values = daily[field];
    return Array.isArray(values) ? values[index] : null;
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
      sunrise: readTime(detail('sunrise', i)),
      sunset: readTime(detail('sunset', i)),
      uvIndex: optional(detail('uv_index_max', i)),
    };
  });

  return {
    fetchedAt: fetchedAt.toISOString(),
    current: {
      temperature: number(current.temperature_2m, 'current.temperature_2m'),
      condition: conditionFor(number(current.weather_code, 'current.weather_code')),
      isDay: number(current.is_day, 'current.is_day') === 1,
      feelsLike: optional(current.apparent_temperature),
      humidity: optional(current.relative_humidity_2m),
      wind: optional(current.wind_speed_10m),
    },
    days,
    hours: parseHours(root.hourly, readTime),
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
