import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { CalendarFeeds } from './calendar-feeds.ts';
import { REFRESH_MS, RETRY_MS } from './refreshing-cache.ts';
import { feedOf } from './still-feeds.ts';

let names: Map<number, string>;
let log: string[];
let requests: string[];
let answer: (url: string) => Promise<Response>;
let feeds: CalendarFeeds;

const calendar = (name: string) =>
  new Response(`BEGIN:VCALENDAR\nX-WR-CALNAME:${name}\nBEGIN:VEVENT\nEND:VEVENT\nEND:VCALENDAR`);

beforeEach(() => {
  vi.useFakeTimers();
  names = new Map([[1, 'Soccer'], [2, 'School']]);
  log = [];
  requests = [];
  answer = async (url) => calendar(url);
  feeds = new CalendarFeeds({
    timeZone: 'America/New_York',
    nameOf: (id) => names.get(id),
    warn: (message) => log.push(message),
    fetcher: ((url: string) => (requests.push(url), answer(url))) as typeof fetch,
  });
});
afterEach(() => {
  feeds.stopAll();
  vi.useRealTimers();
});

test('starts at once, or later with what was already retrieved', async () => {
  feeds.start(1, 'https://a.example/');
  feeds.start(2, 'https://b.example/', feedOf({ name: 'First' }));
  expect(feeds.get(2)?.latest?.name).toBe('First');
  await vi.advanceTimersByTimeAsync(REFRESH_MS - 1);
  expect(requests).toEqual(['https://a.example/']);
  expect(feeds.get(1)?.latest?.name).toBe('https://a.example/');
  await vi.advanceTimersByTimeAsync(1);
  expect(requests.sort()).toEqual(['https://a.example/', 'https://a.example/', 'https://b.example/']);
});

test('makes no more requests to an address that was replaced or removed', async () => {
  feeds.start(1, 'https://a.example/');
  await vi.advanceTimersByTimeAsync(0);
  feeds.start(1, 'https://b.example/');
  await vi.advanceTimersByTimeAsync(REFRESH_MS);
  expect(requests).toEqual(['https://a.example/', 'https://b.example/', 'https://b.example/']);
  feeds.stop(1);
  feeds.stop(1);
  expect(feeds.get(1)).toBeUndefined();
  await vi.advanceTimersByTimeAsync(REFRESH_MS * 2);
  expect(requests).toHaveLength(3);
});

test('ignores the answer to a request that was under way when its feed stopped', async () => {
  const waiting: ((response: Response | Error) => void)[] = [];
  answer = () =>
    new Promise((resolve, reject) =>
      waiting.push((result) => (result instanceof Error ? reject(result) : resolve(result))),
    );
  feeds.start(1, 'https://a.example/');
  feeds.start(2, 'https://b.example/');
  feeds.start(1, 'https://c.example/', feedOf({ name: 'New' }));
  feeds.stop(2);
  waiting[0]!(calendar('Old'));
  waiting[1]!(new TypeError('offline'));
  await vi.advanceTimersByTimeAsync(RETRY_MS * 2);
  expect(feeds.get(1)?.latest?.name).toBe('New');
  expect(requests).toHaveLength(2);
  expect(log).toEqual([]);
});

test('logs problems with the name that the calendar has by then', async () => {
  feeds.start(1, 'https://a.example/secret');
  await vi.advanceTimersByTimeAsync(0);
  names.set(1, 'Reese soccer');
  answer = async () => new Response('', { status: 404 });
  await vi.advanceTimersByTimeAsync(REFRESH_MS);
  expect(log).toEqual([
    'Calendar "Soccer" has 1 events that could not be read',
    'Calendar "Reese soccer" could not be retrieved: the address answered 404',
  ]);
});
