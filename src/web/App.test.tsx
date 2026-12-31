// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { HubState } from '../shared/api.ts';
import { App } from './App.tsx';
import { shareSpace } from './Home.tsx';
import { CODE_ADDRESS, CODE_QR } from './project-address.ts';
import { busyEvents, minutes, NOW, sampleCalendars, sampleState, sampleWeather } from './test-data.ts';

let state: HubState;
let online: boolean;
const reload = vi.fn();
const play = vi.fn(async (_src: string) => {});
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
  vi.stubGlobal('Audio', function Audio(src: string) {
    return { play: () => play(src) };
  });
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
  play.mockReset().mockResolvedValue();
});

const open = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const current = () => screen.getByRole('button', { current: 'page' }).textContent;
const events = () => screen.getAllByRole('listitem').map((event) => event.textContent);

test('shows the time, date, weather, outlook and events', async () => {
  await show();
  expect(screen.getByText('10:42')).toBeTruthy();
  expect(screen.getByText('AM', { ignore: '[aria-hidden] *' })).toBeTruthy();
  expect(screen.getByText('Friday, December 25')).toBeTruthy();
  expect(within(screen.getByLabelText('Weather now')).getByText('Home')).toBeTruthy();
  expect(screen.getByTestId('temperature').textContent).toBe('48°');
  expect(screen.getByRole('heading', { name: 'Partly cloudy' })).toBeTruthy();
  expect(screen.getByLabelText('Today’s weather').textContent).toBe('High54°Low37°Rain or snow10%');
  // Breakfast is over.
  expect(events()).toEqual([
    'All dayChristmasFamily',
    '4:00 PMto 6:00 PMDinnerFamily · Grandma’s house',
    '10:00 PMFlight to DenverFamily · Terminal B',
  ]);
  expect(screen.queryByRole('button', { name: /more events today/ })).toBeNull();
  expect(screen.queryByText(/Open-Meteo/)).toBeNull();
  expect(screen.queryByText(/Updated/)).toBeNull();
});

test('changes the minute, and the date and events at midnight', async () => {
  vi.setSystemTime(Date.parse('2026-12-26T04:58:59.500Z'));
  state = sampleState({ weather: sampleWeather({ fetchedAt: '2026-12-26T04:50:00Z' }) });
  await show();
  expect(screen.getByText('11:58')).toBeTruthy();
  await pass(500);
  expect(screen.getByText('11:59')).toBeTruthy();
  await pass(minutes(1));
  expect(screen.getByText('12:00')).toBeTruthy();
  expect(screen.getByText('Saturday, December 26')).toBeTruthy();
  expect(events()).toEqual([
    'Until2:15 AMFlight to DenverFamily · Terminal B',
    '9:00 AMto 10:30 AMWinter tournamentSoccer · Field 2',
  ]);
});

test('uses a night icon after dark and a day icon by day', async () => {
  state.weather!.current = { ...state.weather!.current, condition: 'clear', isDay: false };
  await show();
  expect(icon()).toBe('clear-night');
  state.weather!.current = { ...state.weather!.current, condition: 'clear', isDay: true };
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
  open('About Family Hub');
  expect(screen.getByText('Weather data by Open-Meteo.com')).toBeTruthy();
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

const days = () => screen.getAllByRole('region').map((day) => day.textContent);

test('opens Our Week with seven days, their forecasts and events', async () => {
  await show();
  expect(current()).toBe('Home');
  open('Our Week');
  expect(current()).toBe('Our Week');
  expect(days()).toEqual([
    'Today 2554°37°All dayChristmasFamily8:00 AMto 9:00 AMBreakfastFamily' +
      '4:00 PMto 6:00 PMDinnerFamily · Grandma’s house10:00 PMFlight to DenverFamily · Terminal B',
    'Sat 2651°39°Until2:15 AMFlight to DenverFamily · Terminal B' +
      '9:00 AMto 10:30 AMWinter tournamentSoccer · Field 2',
    'Sun 2747°38°Nothing planned',
    'Mon 2852°34°4:00 PMto 5:00 PMPracticeSoccer',
    'Tue 2956°36°Nothing planned',
    'Wed 3039°28°Nothing planned',
    'Thu 3144°30°Nothing planned',
  ]);
  expect(screen.getAllByRole('img', { name: 'Rain' })).toHaveLength(1);
  open('Home');
  expect(screen.getByText('10:42')).toBeTruthy();
});

test('opens a day from the week, and goes back', async () => {
  await show();
  open('Our Week');
  open('Open Saturday, Dec 26');
  expect(screen.getByRole('heading', { name: 'Saturday' })).toBeTruthy();
  expect(screen.getByText('Dec 26')).toBeTruthy();
  expect(events()).toEqual([
    'Until2:15 AMFlight to DenverFamily · Terminal B',
    '9:00 AMto 10:30 AMWinter tournamentSoccer · Field 2',
  ]);
  expect(current()).toBe('Our Week');
  open('Back to Our Week');
  expect(days()).toHaveLength(7);
  open('Open Sunday, Dec 27');
  expect(screen.getByText('Nothing planned')).toBeTruthy();
  open('Our Week');
  expect(days()).toHaveLength(7);
});

test('moves the week on at midnight, even without the hub', async () => {
  vi.setSystemTime(Date.parse('2026-12-26T04:59:00Z'));
  await show();
  open('Our Week');
  open('Open Today, Dec 25');
  online = false;
  fireEvent.pointerDown(document.body);
  await pass(minutes(1));
  // The day that was open is over, so the week takes its place.
  expect(days()).toHaveLength(7);
  expect(days()[0]).toContain('Today 26');
  expect(days()[6]).toContain('Fri 1');
});

test('says when nothing is left, planned or set up', async () => {
  state = sampleState({ events: [] });
  await show();
  expect(screen.getByText('Nothing else today')).toBeTruthy();
  open('Our Week');
  expect(screen.getAllByText('Nothing planned')).toHaveLength(7);

  state = sampleState({ events: [], calendars: [] });
  await pass(30_000);
  expect(screen.getByText('No calendars set up')).toBeTruthy();
  expect(screen.getByText(state.manageUrl)).toBeTruthy();
  expect(screen.queryByText('Nothing planned')).toBeNull();
  open('Home');
  expect(screen.getByText('No calendars set up')).toBeTruthy();
  expect(screen.getByText(state.manageUrl)).toBeTruthy();
  expect(screen.queryByText(/^Calendar (out|un)/)).toBeNull();
});

test('names calendars that are out of date or unavailable', async () => {
  const [family, soccer] = sampleCalendars();
  const calendars = (since: string | null) => [family!, { ...soccer!, lastUpdated: since }];
  state = sampleState({ calendars: calendars('2026-12-25T11:55:00Z') });
  await show();
  expect(screen.getByText('Calendar out of date')).toBeTruthy();
  expect(events()).toHaveLength(3);
  open('Our Week');
  expect(screen.getByText('Soccer was last updated at 6:55 AM.')).toBeTruthy();

  state = sampleState({ calendars: calendars('2026-12-23T11:55:00Z') });
  await pass(30_000);
  expect(screen.getByText('Soccer was last updated on Wednesday at 6:55 AM.')).toBeTruthy();
  state = sampleState({ calendars: calendars('2026-12-12T11:55:00Z') });
  await pass(30_000);
  expect(screen.getByText('Soccer was last updated on Dec 12 at 6:55 AM.')).toBeTruthy();

  // With a calendar missing, an empty day may not really be empty.
  state = sampleState({ calendars: calendars(null), events: [] });
  await pass(30_000);
  expect(screen.getByText('Soccer is unavailable.')).toBeTruthy();
  expect(screen.queryByText('Nothing planned')).toBeNull();
  expect(screen.getAllByText('No events to show')).toHaveLength(7);
  open('Home');
  expect(screen.getByText('Calendar unavailable')).toBeTruthy();
  expect(screen.getByText('No events to show')).toBeTruthy();
});

test('shows days and events without a forecast when there is no weather', async () => {
  state = sampleState({ weather: null });
  await show();
  open('Our Week');
  expect(events()).toHaveLength(7);
  expect(screen.queryByText(/°/, { ignore: '[aria-hidden] *' })).toBeNull();
});

test('counts the events that do not fit, and opens the calendar from the count', async () => {
  const size = (name: string, value: (element: HTMLElement) => number) =>
    vi.spyOn(HTMLElement.prototype, name as 'offsetHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return value(this);
    });
  size('offsetHeight', (element) => (element.tagName === 'LI' ? 100 : 0));
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(480);
  state = sampleState({ events: busyEvents() });
  await show();
  expect(events()).toHaveLength(4);
  open('11 more events today');
  expect(current()).toBe('Our Week');
  // Today's own page, with all of them.
  expect(screen.getByRole('heading', { name: 'Today' })).toBeTruthy();
  expect(events()).toHaveLength(16);
});

test.each([
  ['all of both', 700, 3, 3, [3, 3]],
  ['half each', 700, 9, 9, [3, 3]],
  ['more events when there are few tasks', 700, 9, 1, [5, 1]],
  ['more tasks when there are few events', 700, 1, 9, [1, 5]],
  ['only events without tasks', 700, 9, 0, [6, 0]],
  ['one of each in too little space', 50, 9, 9, [1, 1]],
])('fits %s', (_, space, events, tasks, expected) => {
  const rows = (count: number) => ({ heights: Array<number>(count).fill(100), gap: 10 });
  expect(shareSpace(space, rows(events), rows(tasks))).toEqual(expected);
});

test('fits tasks of different heights', () => {
  const events = { heights: [100], gap: 0 };
  expect(shareSpace(400, events, { heights: [80, 120, 80, 80], gap: 10 })).toEqual([1, 3]);
});

test('returns home 2 minutes after the last touch or scroll', async () => {
  await show();
  open('Our Week');
  open('Open Today, Dec 25');
  fireEvent.pointerDown(document.body);
  await pass(minutes(2) - 1);
  expect(current()).toBe('Our Week');
  fireEvent.scroll(screen.getByTestId('events'));
  await pass(minutes(2) - 1);
  expect(current()).toBe('Our Week');
  await pass(1);
  expect(current()).toBe('Home');
});

test('changes screens while the hub is unreachable', async () => {
  await show();
  online = false;
  await pass(minutes(6));
  open('Our Week');
  expect(events()).toHaveLength(7);
  expect(screen.getByText('Not updating since 10:42 AM')).toBeTruthy();
  open('Home');
  expect(events()).toHaveLength(3);
});

test('puts off a reload until nobody is using the display', async () => {
  await show();
  state = sampleState({ version: 'v2' });
  for (let i = 0; i < 5; i++) {
    fireEvent.pointerDown(document.body);
    await pass(minutes(1));
  }
  expect(reload).not.toHaveBeenCalled();
  await pass(minutes(2));
  expect(reload).toHaveBeenCalledTimes(1);
});

test('opens About from every screen, and leaves it by the navigation bar', async () => {
  await show();
  const visit = (destination: string) => {
    open('About Family Hub');
    expect(screen.getByRole('heading', { name: 'About Family Hub' })).toBeTruthy();
    expect(screen.queryByRole('button', { current: 'page' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'About Family Hub' })).toBeNull();
    open(destination);
    expect(current()).toBe(destination);
  };
  visit('Our Week');
  visit('Our Week');
  open('Open Saturday, Dec 26');
  visit('Home');
});

test('closes About to the screen it was opened from', async () => {
  await show();
  const closeAbout = () => {
    open('About Family Hub');
    open('Close');
    expect(screen.queryByRole('heading', { name: 'About Family Hub' })).toBeNull();
  };
  closeAbout();
  expect(current()).toBe('Home');
  open('Our Week');
  closeAbout();
  expect(screen.getByRole('button', { name: 'Open Today, Dec 25' })).toBeTruthy();
  open('Open Saturday, Dec 26');
  closeAbout();
  expect(screen.getByRole('heading', { name: 'Saturday' })).toBeTruthy();
  open('Tasks');
  closeAbout();
  expect(current()).toBe('Tasks');
  // The other screens have a way back of their own.
  expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
});

test('closes About to Our Week when the day it was opened from is over', async () => {
  vi.setSystemTime(Date.parse('2026-12-26T04:59:00Z'));
  await show();
  open('Our Week');
  open('Open Today, Dec 25');
  open('About Family Hub');
  await pass(minutes(1));
  open('Close');
  expect(screen.getByRole('button', { name: 'Open Today, Dec 26' })).toBeTruthy();
});

test('gives credits, licenses, the developer and the code, with nothing to follow', async () => {
  await show();
  open('About Family Hub');
  for (const text of [
    'Nathan Anderson',
    'Weather data by Open-Meteo.com',
    'Numbers are rounded and conditions are grouped.',
    'Creative Commons Attribution 4.0 license',
    'React',
    /MIT license/,
    'GNU General Public License v3',
    'github.com/nathanderson/family-hub',
  ]) {
    expect(screen.getByText(text)).toBeTruthy();
  }
  expect(CODE_QR.address).toBe(CODE_ADDRESS);
  expect(document.querySelector('a')).toBeNull();
  expect(document.body.textContent).not.toContain('@');
});

test('opens the hidden picture, and closes it with a touch', async () => {
  await show();
  open('About Family Hub');
  expect(screen.queryByTestId('picture')).toBeNull();
  expect(play).not.toHaveBeenCalled();
  open('Open the picture');
  expect(screen.getByTestId('picture')).toBeTruthy();
  expect(play).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('eddy-hi'));
  open('Close the picture');
  expect(play).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId('picture')).toBeNull();
  expect(screen.getByRole('heading', { name: 'About Family Hub' })).toBeTruthy();
});

test.each([false, true])('returns home from About after 2 minutes, picture open: %s', async (picture) => {
  await show();
  open('About Family Hub');
  if (picture) open('Open the picture');
  fireEvent.pointerDown(document.body);
  await pass(minutes(2));
  expect(current()).toBe('Home');
  open('About Family Hub');
  expect(screen.queryByTestId('picture')).toBeNull();
});

test('shows the hidden picture even if its sound cannot play', async () => {
  play.mockRejectedValue(new DOMException('No sound', 'NotSupportedError'));
  await show();
  open('About Family Hub');
  open('Open the picture');
  await pass(0);
  expect(screen.getByTestId('picture')).toBeTruthy();
});
