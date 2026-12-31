import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Weather } from '../shared/api.ts';
import { REFRESH_MS, RETRY_MS, RefreshingCache } from './refreshing-cache.ts';

const weather = (temperature: number): Weather => ({
  fetchedAt: '2026-12-25T15:00:00.000Z',
  current: {
    temperature,
    condition: 'clear',
    isDay: true,
    feelsLike: null,
    humidity: null,
    wind: null,
  },
  days: [],
  hours: [],
});

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

test('refreshes every 10 minutes, and reading never retrieves', async () => {
  const retrieve = vi.fn(async () => weather(50));
  const cache = new RefreshingCache(retrieve, vi.fn());
  await cache.start();
  for (let i = 0; i < 100; i++) void cache.latest;
  expect(retrieve).toHaveBeenCalledTimes(1);

  await vi.advanceTimersByTimeAsync(REFRESH_MS - 1);
  expect(retrieve).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(retrieve).toHaveBeenCalledTimes(2);
  cache.stop();
});

test('keeps old data on failure and retries every minute until it recovers', async () => {
  const onError = vi.fn();
  const retrieve = vi
    .fn<() => Promise<Weather>>()
    .mockResolvedValueOnce(weather(50))
    .mockRejectedValueOnce(new Error('offline'))
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue(weather(60));
  const cache = new RefreshingCache(retrieve, onError);
  const started = Date.now();
  await cache.start();
  await vi.advanceTimersByTimeAsync(REFRESH_MS + RETRY_MS);
  expect(retrieve).toHaveBeenCalledTimes(3);
  expect(onError).toHaveBeenCalledTimes(2);
  expect(cache.latest?.current.temperature).toBe(50);
  expect(cache.lastSuccess).toEqual(new Date(started));

  await vi.advanceTimersByTimeAsync(RETRY_MS);
  expect(cache.latest?.current.temperature).toBe(60);
  await vi.advanceTimersByTimeAsync(RETRY_MS);
  expect(retrieve).toHaveBeenCalledTimes(4);
  cache.stop();
});

test('stops, even while a retrieval is under way', async () => {
  const retrieve = vi.fn(async () => weather(50));
  const cache = new RefreshingCache(retrieve, vi.fn());
  const started = cache.start();
  cache.stop();
  await started;
  await vi.advanceTimersByTimeAsync(REFRESH_MS * 2);
  expect(retrieve).toHaveBeenCalledTimes(1);
});

test('waits before the first request when it starts with a value', async () => {
  const retrieve = vi.fn(async () => weather(60));
  const cache = new RefreshingCache(retrieve, vi.fn(), { first: weather(50) });
  await cache.start();
  expect(cache.latest?.current.temperature).toBe(50);
  expect(cache.lastSuccess).toEqual(new Date());
  await vi.advanceTimersByTimeAsync(REFRESH_MS - 1);
  expect(retrieve).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(cache.latest?.current.temperature).toBe(60);
  await vi.advanceTimersByTimeAsync(REFRESH_MS);
  expect(retrieve).toHaveBeenCalledTimes(2);
  cache.stop();
});

test('keeps sources apart, whether one fails or never answers', async () => {
  const stuck = new RefreshingCache(() => new Promise<string>(() => {}), vi.fn());
  const failing = new RefreshingCache<string>(() => Promise.reject(new Error('offline')), vi.fn());
  const retrieve = vi.fn(async () => 'events');
  const working = new RefreshingCache(retrieve, vi.fn());
  void stuck.start();
  void failing.start();
  void working.start();
  await vi.advanceTimersByTimeAsync(REFRESH_MS);
  expect(retrieve).toHaveBeenCalledTimes(2);
  expect(working.latest).toBe('events');
  expect([failing.latest, failing.lastSuccess, stuck.latest]).toEqual([null, null, null]);
  for (const cache of [stuck, failing, working]) cache.stop();
});
