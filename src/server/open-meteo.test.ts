import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { conditionFor, fetchWeather, forecastUrl, parseForecast } from './open-meteo.ts';

const sample = () => JSON.parse(readFileSync('tests/fixtures/open-meteo.json', 'utf8'));
const now = new Date('2026-12-25T15:42:00Z');
const location = {
  latitude: 40.7128,
  longitude: -74.006,
  timeZone: 'America/New_York',
  temperatureUnit: 'fahrenheit',
} as const;

test('converts a response to the hub’s own shape', () => {
  const weather = parseForecast(sample(), now);
  expect(weather.fetchedAt).toBe('2026-12-25T15:42:00.000Z');
  expect(weather.current).toEqual({
    temperature: 47.6,
    condition: 'partly',
    isDay: true,
    feelsLike: 42.3,
    humidity: 61,
    wind: 8.7,
  });
  expect(weather.days).toHaveLength(6);
  expect(weather.days[2]).toEqual({
    date: '2026-12-27',
    condition: 'rain',
    high: 47,
    low: 38,
    precipitationChance: 85,
    sunrise: '2026-12-27T12:18:00.000Z',
    sunset: '2026-12-27T21:35:00.000Z',
    uvIndex: 0.4,
  });
  expect(weather.days[5]).toMatchObject({ precipitationChance: null, uvIndex: null });
  expect(weather.hours).toHaveLength(3);
  expect(weather.hours[1]).toEqual({
    time: '2026-12-25T16:00:00.000Z',
    condition: 'rain',
    isDay: true,
    temperature: 48.4,
    precipitationChance: 40,
  });
  expect(weather.hours[2]).toMatchObject({ isDay: false, precipitationChance: null });
});

test('keeps the weather when details are missing or make no sense', () => {
  const { current, daily, hourly, ...rest } = sample();
  const weather = parseForecast(
    {
      ...rest,
      current: { ...current, apparent_temperature: undefined, relative_humidity_2m: '61', wind_speed_10m: null },
      daily: { ...daily, sunrise: undefined, sunset: ['soon', '2026-13-45T99:99'], uv_index_max: 'low' },
      hourly: { ...hourly, temperature_2m: [46.9, null, 44.1], precipitation_probability: undefined },
    },
    now,
  );
  expect(weather.current).toMatchObject({ temperature: 47.6, feelsLike: null, humidity: null, wind: null });
  expect(weather.days).toHaveLength(6);
  for (const day of weather.days) {
    expect(day).toMatchObject({ sunrise: null, sunset: null, uvIndex: null });
  }
  expect(weather.hours.map(({ temperature }) => temperature)).toEqual([46.9, 44.1]);
  expect(weather.hours[0]!.precipitationChance).toBeNull();
});

test.each([undefined, null, 'none', { time: 'now' }])('has no hours when they are %j', (hourly) => {
  expect(parseForecast({ ...sample(), hourly }, now).hours).toEqual([]);
});

test('leaves out times when their offset is missing', () => {
  const weather = parseForecast({ ...sample(), utc_offset_seconds: undefined }, now);
  expect(weather.hours).toEqual([]);
  expect(weather.days[0]).toMatchObject({ high: 54.1, sunrise: null });
});

// The source keeps the offset from the start of its response after the clocks change.
test.each([
  ['forward', '2026-03-08', -18000, ['T06', 'T07', 'T08', 'T09']],
  ['back', '2026-11-01', -14400, ['T05', 'T06', 'T07', 'T08']],
])('reads every hour once on the night the clocks go %s', (_, date, offset, expected) => {
  const hourly = {
    ...sample().hourly,
    time: ['01', '02', '03', '04'].map((hour) => `${date}T${hour}:00`),
    temperature_2m: [40, 41, 42, 43],
    weather_code: [0, 0, 0, 0],
  };
  const { hours } = parseForecast({ ...sample(), utc_offset_seconds: offset, hourly }, now);
  expect(hours.map(({ time }) => time)).toEqual(expected.map((hour) => `${date}${hour}:00:00.000Z`));
});

test('maps weather codes, with a fallback for unknown ones', () => {
  expect([1, 48, 82, 67, 86, 97].map(conditionFor)).toEqual([
    'clear',
    'fog',
    'rain',
    'sleet',
    'snow',
    'storm',
  ]);
  expect(conditionFor(42)).toBe('unknown');
});

test.each([
  ['not an object', () => 'oops', 'body'],
  ['no current section', () => ({ ...sample(), current: undefined }), 'current'],
  [
    'a temperature that is text',
    () => ({ ...sample(), current: { ...sample().current, temperature_2m: '47' } }),
    'current.temperature_2m',
  ],
  [
    'a short daily list',
    () => ({ ...sample(), daily: { ...sample().daily, temperature_2m_max: [54] } }),
    'daily.temperature_2m_max',
  ],
  ['no days', () => ({ ...sample(), daily: { ...sample().daily, time: [] } }), 'daily.time'],
])('rejects %s', (_, body, field) => {
  expect(() => parseForecast(body(), now)).toThrow(field);
});

test('asks for the configured place, unit and time zone', () => {
  const query = new URL(forecastUrl(location)).searchParams;
  expect(query.get('temperature_unit')).toBe('fahrenheit');
  expect(query.get('timezone')).toBe('America/New_York');
  expect(query.get('forecast_days')).toBe('8');
  expect(query.get('forecast_hours')).toBe('24');
  expect(query.get('wind_speed_unit')).toBe('mph');
  const celsius = new URL(forecastUrl({ ...location, temperatureUnit: 'celsius' })).searchParams;
  expect(celsius.get('wind_speed_unit')).toBe('kmh');
});

test('sets a timeout and keeps coordinates out of errors', async () => {
  let signal: AbortSignal | null | undefined;
  const failing = async (_: unknown, init?: RequestInit) => {
    signal = init?.signal;
    return new Response('busy', { status: 503 });
  };
  const error = await fetchWeather(location, failing).catch((e: Error) => e);
  expect(signal).toBeInstanceOf(AbortSignal);
  expect(String(error)).toContain('503');
  expect(String(error)).not.toContain('40.7');
});
