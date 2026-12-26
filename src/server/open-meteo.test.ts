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
  expect(weather.current).toEqual({ temperature: 47.6, condition: 'partly', isDay: true });
  expect(weather.days).toHaveLength(6);
  expect(weather.days[2]).toEqual({
    date: '2026-12-27',
    condition: 'rain',
    high: 47,
    low: 38,
    precipitationChance: 85,
  });
  expect(weather.days[5]?.precipitationChance).toBeNull();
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
