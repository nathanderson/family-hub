// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { HubState } from '../shared/api.ts';
import { App } from './App.tsx';
import { minutes, NOW, sampleState, sampleWeather } from './test-data.ts';

let state: HubState;
let online: boolean;
const reload = vi.fn();
const fetcher = vi.fn(async () => {
  if (!online) throw new TypeError('Failed to fetch');
  return Response.json(state);
});

const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const show = async () => {
  render(<App page={{ version: 'v1', loadedAt: Date.now() }} reload={reload} />);
  await pass(0);
};
const icon = () => document.querySelector('[aria-label="Weather now"] svg')?.getAttribute('data-icon');

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  vi.stubGlobal('fetch', fetcher);
  // jsdom has no layout to observe. The browser tests cover how the clock is sized.
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  sessionStorage.clear();
  state = sampleState();
  online = true;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  reload.mockReset();
  fetcher.mockClear();
});

test('shows the time, date, weather, outlook, forecast and credit', async () => {
  await show();
  expect(screen.getByText('10:42')).toBeTruthy();
  expect(screen.getByText('AM', { ignore: '[aria-hidden] *' })).toBeTruthy();
  expect(screen.getByText('Friday, December 25')).toBeTruthy();
  expect(screen.getByText('Home')).toBeTruthy();
  expect(screen.getByTestId('temperature').textContent).toBe('48°');
  expect(screen.getByRole('heading', { name: 'Partly cloudy' })).toBeTruthy();
  expect(screen.getByLabelText('Today').textContent).toBe('High54°Low37°Rain or snow10%');
  const days = screen.getAllByRole('listitem').map((day) => day.textContent);
  expect(days).toEqual(['Sat51°39°', 'Sun47°38°', 'Mon52°34°', 'Tue56°36°']);
  expect(screen.getByText(/Open-Meteo\.com/).closest('a')).toBeNull();
  expect(screen.queryByText(/Updated/)).toBeNull();
});

test('changes the minute, and the date and forecast at midnight', async () => {
  vi.setSystemTime(Date.parse('2026-12-26T04:58:59.500Z'));
  state = sampleState({ weather: sampleWeather({ fetchedAt: '2026-12-26T04:50:00Z' }) });
  await show();
  expect(screen.getByText('11:58')).toBeTruthy();
  await pass(500);
  expect(screen.getByText('11:59')).toBeTruthy();
  await pass(minutes(1));
  expect(screen.getByText('12:00')).toBeTruthy();
  expect(screen.getByText('Saturday, December 26')).toBeTruthy();
  expect(screen.getAllByRole('listitem')[0]?.textContent).toContain('Sun');
});

test('uses a night icon after dark and a day icon by day', async () => {
  state.weather!.current = { temperature: 41, condition: 'clear', isDay: false };
  await show();
  expect(icon()).toBe('clear-night');
  state.weather!.current = { temperature: 41, condition: 'clear', isDay: true };
  await pass(30_000);
  expect(icon()).toBe('clear-day');
});

test('shows an unrecognized condition as a neutral icon with no words', async () => {
  state.weather!.current.condition = 'unknown';
  await show();
  expect(icon()).toBe('unknown');
  expect(screen.getByTestId('temperature').textContent).toBe('48°');
});

test('says when old weather was updated, and stops once it is fresh', async () => {
  state = sampleState({ weather: sampleWeather({ fetchedAt: '2026-12-25T14:15:00Z' }) });
  await show();
  expect(screen.getByText('Updated 9:15 AM')).toBeTruthy();
  state = sampleState();
  await pass(30_000);
  expect(screen.queryByText(/Updated/)).toBeNull();
});

test.each([
  ['missing', null],
  ['over 6 hours old', sampleWeather({ fetchedAt: '2026-12-25T09:00:00Z' })],
])('shows a message when weather is %s', async (_, weather) => {
  state = sampleState({ weather });
  await show();
  expect(screen.getByText('Weather unavailable')).toBeTruthy();
  expect(screen.getByText('10:42')).toBeTruthy();
  expect(screen.queryByTestId('temperature')).toBeNull();
  expect(screen.queryByText(/Open-Meteo/)).toBeNull();
});

test('follows changed settings', async () => {
  await show();
  state = sampleState({ settings: { ...state.settings, clockFormat: '24h', locationName: 'Lake' } });
  await pass(30_000);
  expect(screen.getByText('10:42')).toBeTruthy();
  expect(screen.queryByText('AM')).toBeNull();
  expect(screen.getByText('Lake')).toBeTruthy();
});

test('polls at least once a minute', async () => {
  await show();
  await pass(minutes(5));
  expect(fetcher.mock.calls.length).toBeGreaterThanOrEqual(10);
});

test('says nothing about a brief outage', async () => {
  await show();
  online = false;
  await pass(minutes(2));
  expect(screen.queryByText(/Not updating/)).toBeNull();
  expect(screen.getByText('10:44')).toBeTruthy();
  expect(screen.getByTestId('temperature')).toBeTruthy();
});

test('reports a long outage, keeps running and recovers', async () => {
  await show();
  online = false;
  await pass(minutes(5));
  expect(screen.getByText('Not updating since 10:42 AM')).toBeTruthy();
  expect(screen.getByTestId('temperature')).toBeTruthy();
  await pass(minutes(3));
  expect(screen.getByText('10:50')).toBeTruthy();
  online = true;
  await pass(30_000);
  expect(screen.queryByText(/Not updating/)).toBeNull();
  expect(reload).not.toHaveBeenCalled();
});

test('explains itself when the hub cannot be reached at first', async () => {
  online = false;
  await show();
  expect(screen.getByText('Can’t reach the hub')).toBeTruthy();
  online = true;
  await pass(5_000);
  expect(screen.getByText('10:42')).toBeTruthy();
});

test('reloads for a new version once, even if the page stays the same', async () => {
  await show();
  await pass(minutes(5));
  expect(reload).not.toHaveBeenCalled();
  state = sampleState({ version: 'v2' });
  await pass(minutes(5));
  expect(reload).toHaveBeenCalledTimes(1);
});

test('reloads at 3:00 AM', async () => {
  vi.setSystemTime(Date.parse('2026-12-26T07:59:00Z'));
  await show();
  await pass(minutes(1) - 1);
  expect(reload).not.toHaveBeenCalled();
  await pass(30_000);
  expect(reload).toHaveBeenCalledTimes(1);
});

test('waits for the hub before the nightly reload', async () => {
  vi.setSystemTime(Date.parse('2026-12-26T07:59:00Z'));
  await show();
  online = false;
  await pass(minutes(30));
  expect(reload).not.toHaveBeenCalled();
  expect(screen.getByText('3:29')).toBeTruthy();
  online = true;
  await pass(30_000);
  expect(reload).toHaveBeenCalledTimes(1);
});

test('shows a message after a render error and retries when the hub answers', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await show();
  state = sampleState({ weather: { ...sampleWeather(), days: null } as never });
  await pass(30_000);
  expect(screen.getByText('Something went wrong')).toBeTruthy();
  online = false;
  await pass(minutes(1));
  expect(reload).not.toHaveBeenCalled();
  online = true;
  await pass(minutes(1));
  expect(reload).toHaveBeenCalledTimes(1);
});
