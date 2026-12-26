import { expect, test } from 'vitest';
import { isNotUpdating, viewWeather } from './freshness.ts';
import { minutes, NOW, sampleWeather } from './test-data.ts';

const NY = 'America/New_York';
const aged = (age: number) => sampleWeather({ fetchedAt: new Date(NOW - age).toISOString() });

test('mentions the age only after 60 minutes', () => {
  expect(viewWeather(aged(minutes(30)), NOW, NY)?.oldSince).toBeNull();
  expect(viewWeather(aged(minutes(60)), NOW, NY)?.oldSince).toBeNull();
  expect(viewWeather(aged(minutes(60) + 1), NOW, NY)?.oldSince).toBe(NOW - minutes(60) - 1);
});

test('gives up after 6 hours, or with no data', () => {
  expect(viewWeather(aged(minutes(360)), NOW, NY)).not.toBeNull();
  expect(viewWeather(aged(minutes(360) + 1), NOW, NY)).toBeNull();
  expect(viewWeather(null, NOW, NY)).toBeNull();
});

test('separates today from the next four days', () => {
  const view = viewWeather(sampleWeather(), NOW, NY);
  expect(view?.today.date).toBe('2026-12-25');
  expect(view?.next.map((day) => day.date)).toEqual([
    '2026-12-26',
    '2026-12-27',
    '2026-12-28',
    '2026-12-29',
  ]);
});

test('moves on at midnight without new data', () => {
  const fetchedAt = '2026-12-26T04:50:00Z';
  const midnight = Date.parse('2026-12-26T05:00:00Z');
  const weather = sampleWeather({ fetchedAt });
  expect(viewWeather(weather, midnight - 1, NY)?.today.date).toBe('2026-12-25');
  const view = viewWeather(weather, midnight, NY);
  expect(view?.today.date).toBe('2026-12-26');
  expect(view?.next.map((day) => day.date)).toEqual([
    '2026-12-27',
    '2026-12-28',
    '2026-12-29',
    '2026-12-30',
  ]);
});

test('reports a lost connection after 5 minutes', () => {
  expect(isNotUpdating(NOW - minutes(5) + 1, NOW)).toBe(false);
  expect(isNotUpdating(NOW - minutes(5), NOW)).toBe(true);
});
