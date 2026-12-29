// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { HubState } from '../shared/api.ts';
import { App } from './App.tsx';
import { comingHours } from './freshness.ts';
import { minutes, NOW, sampleHours, sampleState, sampleWeather } from './test-data.ts';

let state: HubState;
let online: boolean;

const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const show = async () => {
  render(<App page={{ version: 'v1', loadedAt: Date.now() }} reload={() => {}} />);
  await pass(0);
};
const open = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const showWeather = async () => {
  await show();
  open('More about the weather');
};
const isOpen = () => screen.queryByRole('heading', { name: 'Weather', level: 1 }) !== null;
const current = () => screen.queryByRole('button', { current: 'page' })?.textContent;
const now = () => screen.getByLabelText('Weather now').textContent;
const figures = () => screen.getByLabelText('Today’s weather').textContent;
const rows = (name: string) =>
  within(screen.getByRole('region', { name })).queryAllByRole('listitem');
const texts = (name: string) => rows(name).map((row) => row.textContent);
const icons = (name: string) =>
  rows(name).map((row) => row.querySelector('svg')!.getAttribute('data-icon'));

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  vi.stubGlobal('fetch', async () => {
    if (!online) throw new TypeError('Failed to fetch');
    return Response.json(state);
  });
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  state = sampleState();
  online = true;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('shows the details of today, the next 12 hours and the next three days', async () => {
  await showWeather();
  expect(now()).toBe('48°HomePartly cloudyFeels like 42°');
  expect(figures()).toBe(
    'High54°Low37°Rain or snow10%Humidity61%Wind9 mphUV index2Sunrise7:18 AMSunset4:34 PM',
  );
  expect(texts('Next 12 hours')).toEqual([
    '11 AM49°1%',
    '1 PM47°3%',
    '3 PM45°5%',
    '5 PM43°7%',
    '7 PM41°9%',
    '9 PM39°11%',
  ]);
  expect(icons('Next 12 hours')).toEqual([
    ...Array(3).fill('clear-day'),
    ...Array(3).fill('clear-night'),
  ]);
  expect(texts('Next 3 days')).toEqual([
    'SaturdayCloudy20%51°39°',
    'SundayRain85%47°38°',
    'MondayPartly cloudy5%52°34°',
  ]);
});

test('follows the configured units and clock', async () => {
  state.settings = { ...state.settings, temperatureUnit: 'celsius', clockFormat: '24h' };
  await showWeather();
  expect(figures()).toContain('Wind9 km/h');
  expect(figures()).toContain('Sunrise07:18Sunset16:34');
  expect(texts('Next 12 hours')[2]).toBe('15:0045°5%');
});

test('puts a dash in place of what is missing', async () => {
  const weather = sampleWeather({ hours: [] });
  Object.assign(weather.current, { feelsLike: null, humidity: null, wind: null });
  Object.assign(weather.days[0]!, { sunrise: null, sunset: null, uvIndex: null });
  state = sampleState({ weather: { ...weather, days: weather.days.slice(0, 2) } });
  await showWeather();
  expect(now()).toContain('Feels like –');
  expect(figures()).toBe(
    'High54°Low37°Rain or snow10%Humidity–Wind–UV index–Sunrise–Sunset–',
  );
  expect(screen.queryByText('Next 12 hours')).toBeNull();
  expect(texts('Next 3 days')).toHaveLength(1);
});

test('closes to Home, and can be left for any other screen', async () => {
  await showWeather();
  expect(current()).toBeUndefined();
  open('Close');
  expect(current()).toBe('Home');
  expect(isOpen()).toBe(false);
  for (const place of ['Our Week', 'Tasks', 'Home']) {
    open('Home');
    open('More about the weather');
    open(place);
    expect(current()).toBe(place);
  }
});

test('comes back from About, and then closes to Home', async () => {
  await showWeather();
  open('About Family Hub');
  expect(isOpen()).toBe(false);
  open('Close');
  expect(isOpen()).toBe(true);
  open('Close');
  expect(current()).toBe('Home');
});

test('returns home after 2 minutes', async () => {
  await showWeather();
  fireEvent.pointerDown(document.body);
  await pass(minutes(2));
  expect(current()).toBe('Home');
});

test('moves on to the new day at midnight', async () => {
  vi.setSystemTime(Date.parse('2026-12-26T04:59:00Z'));
  state = sampleState({ weather: sampleWeather({ fetchedAt: '2026-12-26T04:50:00Z' }) });
  await showWeather();
  expect(texts('Next 3 days')[0]).toMatch(/^Saturday/);
  await pass(minutes(1));
  expect(figures()).toMatch(/^High51°Low39°/);
  expect(texts('Next 3 days').map((text) => text!.slice(0, 6))).toEqual(['Sunday', 'Monday', 'Tuesda']);
});

test('says when old weather was updated, and closes once it is unavailable', async () => {
  state = sampleState({ weather: sampleWeather({ fetchedAt: '2026-12-25T09:43:00Z' }) });
  await showWeather();
  expect(now()).toContain('Updated 4:43 AM');
  await pass(minutes(1) + 1_000);
  expect(screen.getByText('Weather unavailable')).toBeTruthy();
  expect(isOpen()).toBe(true);
  open('Close');
  expect(current()).toBe('Home');
  expect(screen.queryByRole('button', { name: 'More about the weather' })).toBeNull();
});

test('has six coming hours from a forecast that is 5 hours old, with none that passed', () => {
  const hours = sampleHours(NOW - minutes(300));
  const coming = comingHours(hours, NOW).map(({ time }) => time.slice(11, 13));
  expect(coming).toEqual(['16', '18', '20', '22', '00', '02']);
  // One that could not be read leaves the others at their times.
  const missing = comingHours(hours.filter(({ time }) => !time.includes('T20')), NOW);
  expect(missing.map(({ time }) => time.slice(11, 13))).toEqual(['16', '18', '22', '00', '02']);
  expect(comingHours(hours, Date.parse('2026-12-27T00:00:00Z'))).toEqual([]);
});
