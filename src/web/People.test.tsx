// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { HubState, Person } from '../shared/api.ts';
import { App } from './App.tsx';
import {
  busyEvents,
  minutes,
  NOW,
  sampleCalendars,
  sampleEvents,
  samplePeople,
  sampleState,
  withPeople,
} from './test-data.ts';

let state: HubState;
let online: boolean;
const [nathan, lindsey, reese, colby, noa] = samplePeople() as [Person, Person, Person, Person, Person];

const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const update = async (changes: Partial<HubState>) => {
  state = { ...state, ...changes };
  await pass(30_000);
};
const show = async (changes: Partial<HubState> = {}) => {
  state = sampleState({ people: samplePeople(), events, ...changes });
  render(<App page={{ version: 'v1', loadedAt: Date.now() }} reload={() => {}} />);
  await pass(0);
};
const open = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const row = (title: string) => screen.getByText(title).closest('li')!;
const bar = (title: string) => row(title).children[1] as HTMLElement;
const colors = (title: string) =>
  [...bar(title).children].map((part) => (part as HTMLElement).style.background);
const rows = () => screen.queryAllByRole('listitem').map((item) => item.textContent);
const legend = () =>
  within(screen.getByRole('group', { name: 'Show one person’s events' })).getAllByRole('button');
const marked = () =>
  legend().filter((button) => button.ariaPressed === 'true').map((button) => button.textContent);
const day = (name: RegExp) => screen.getByRole('region', { name }).textContent;

/** Christmas is everyone's, Breakfast nobody's, and the tournament is on Saturday. */
const events = withPeople(sampleEvents(), {
  Christmas: [1, 2, 3, 4, 5],
  Dinner: [3, 4],
  'Flight to Denver': [2],
  'Winter tournament': [3],
  Practice: [4],
});

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  online = true;
  vi.stubGlobal('fetch', async () => {
    if (!online) throw new TypeError('Failed to fetch');
    return Response.json(state);
  });
  // jsdom has no layout to observe. The browser tests cover how much fits.
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test('names people on Home, in the order of the list', async () => {
  await show({ events: events.map((e) => ({ ...e, people: e.title === 'Dinner' ? [4, 3] : e.people })) });
  expect(rows()).toEqual([
    'All dayChristmasEveryone',
    '4:00 PMto 6:00 PMDinnerReese, Colby · Grandma’s house',
    '10:00 PMFlight to DenverLindsey · Terminal B',
  ]);
  expect(colors('Dinner')).toEqual(['var(--lime)', 'var(--green)']);
  expect(colors('Flight to Denver')).toEqual(['var(--coral)']);
  expect(screen.getByText('Reese').style.color).toBe('var(--lime)');
  expect(screen.queryByRole('group')).toBeNull();
});

test('gives events of everyone and of nobody bars of their own', async () => {
  await show({ events: withPeople(sampleEvents(), { Christmas: [1, 2, 3, 4, 5] }) });
  expect(bar('Christmas').className).toContain('everyone');
  expect(bar('Dinner').className).toContain('nobody');
  expect(colors('Christmas').concat(colors('Dinner'))).toEqual([]);
  expect(row('Dinner').textContent).toContain('DinnerFamily · Grandma’s house');
});

test('names both people of a family of two', async () => {
  await show({ people: [nathan, lindsey], events: withPeople(sampleEvents(), { Christmas: [1, 2] }) });
  expect(rows()[0]).toBe('All dayChristmasNathan, Lindsey');
  expect(colors('Christmas')).toHaveLength(2);
});

test('leaves names on Our Week to the legend, except for everyone and nobody', async () => {
  await show();
  open('Our Week');
  expect(day(/^Today/)).toBe(
    'Today 2554°37°All dayChristmasEveryone8:00 AMto 9:00 AMBreakfastFamily' +
      '4:00 PMto 6:00 PMDinnerGrandma’s house10:00 PMFlight to DenverTerminal B',
  );
  expect(day(/^Monday/)).toBe('Mon 2852°34°4:00 PMto 5:00 PMPractice');
  // Not lost on someone who cannot see the colors.
  expect(screen.getByRole('img', { name: 'Reese, Colby' })).toBeTruthy();
  expect(legend().map((button) => button.textContent)).toEqual(
    ['Nathan', 'Lindsey', 'Reese', 'Colby', 'Noa'],
  );
  expect(marked()).toEqual([]);
});

test('names people and the calendar on a day in full', async () => {
  await show();
  open('Our Week');
  open('Open Today, Dec 25');
  expect(rows()).toEqual([
    'All dayChristmasEveryone · Family',
    '8:00 AMto 9:00 AMBreakfastFamily',
    '4:00 PMto 6:00 PMDinnerReese, Colby · Family · Grandma’s house',
    '10:00 PMFlight to DenverLindsey · Family · Terminal B',
  ]);
  expect(legend()).toHaveLength(5);
});

test('lists six people, long names included, and leaves the legend out without any', async () => {
  const long = { id: 6, name: 'Great-Grandmother Wilhelmina X', color: 'pink' as const };
  await show({ people: [...samplePeople(), long] });
  open('Our Week');
  expect(legend().map((button) => button.textContent)).toEqual(
    ['Nathan', 'Lindsey', 'Reese', 'Colby', 'Noa', long.name],
  );
  await update({ people: [], events: sampleEvents() });
  expect(screen.queryByRole('group')).toBeNull();
  expect(day(/^Monday/)).toContain('PracticeSoccer');
});

test('shows one person’s events, with others’ and everyone’s that are also theirs', async () => {
  await show({ dinners: [{ date: '2026-12-27', meal: { id: 1, name: 'Tacos' } }] });
  open('Our Week');
  open('Reese');
  expect(marked()).toEqual(['Reese']);
  expect(rows()).toEqual([
    'All dayChristmasEveryone',
    '4:00 PMto 6:00 PMDinnerGrandma’s house',
    '9:00 AMto 10:30 AMWinter tournamentField 2',
  ]);
  expect(day(/^Sunday/)).toBe('Sun 2747°38°Nothing for ReeseDinnerTacos');
  expect(day(/^Monday/)).toContain('Nothing for Reese');
  expect(screen.queryByText('Nothing planned')).toBeNull();

  open('Colby');
  expect(marked()).toEqual(['Colby']);
  expect(rows()).toHaveLength(3);
  expect(day(/^Monday/)).toContain('Practice');

  open('Colby');
  expect(marked()).toEqual([]);
  expect(rows()).toHaveLength(7);
});

test('does not say that a person has nothing when events could be missing', async () => {
  const [family, soccer] = sampleCalendars();
  await show({ calendars: [family!, { ...soccer!, lastUpdated: null }] });
  open('Our Week');
  open('Noa');
  expect(day(/^Sunday/)).toContain('No events to show');
  expect(screen.queryByText('Nothing for Noa')).toBeNull();
  open('Open Sunday, Dec 27');
  expect(screen.getByText('No events to show')).toBeTruthy();
});

test('keeps showing one person’s events on a day, through its dinner and back', async () => {
  await show();
  open('Our Week');
  open('Reese');
  open('Open Today, Dec 25');
  expect(marked()).toEqual(['Reese']);
  expect(rows()).toHaveLength(2);
  fireEvent.click(screen.getByRole('button', { name: /^Dinner/ }));
  open('Back to Today');
  expect(rows()).toHaveLength(2);
  open('Noa');
  expect(rows()).toEqual(['All dayChristmasEveryone · Family']);
  open('Back to Our Week');
  expect(marked()).toEqual(['Noa']);
  open('Open Sunday, Dec 27');
  expect(screen.getByText('Nothing for Noa')).toBeTruthy();
});

test('gives details back, and counts only that person’s events', async () => {
  const size = (name: string, value: (element: HTMLElement) => number) =>
    vi.spyOn(HTMLElement.prototype, name as 'offsetHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return value(this);
    });
  // An event takes 100, or 50 on one line.
  size('offsetHeight', (element) => (element.className.includes('line') ? 50 : 100));
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(1_000);
  const whose = Object.fromEntries(
    Array.from({ length: 12 }, (_, i) => [`Visit ${i + 1}`, i < 10 ? [1] : [3]]),
  );
  await show({ events: withPeople(busyEvents(), whose) });
  open('Our Week');
  const all = rows().filter((text) => !text!.includes('more'));
  expect(screen.getByText(/^\d+ more$/).textContent).toBe(`${19 - all.length} more`);
  expect(screen.queryByText('to 5:45 PM')).toBeNull();

  open('Reese');
  expect(rows()).toHaveLength(2);
  expect(screen.getAllByText(/^to 5:/)).toHaveLength(2);

  open('Nathan');
  const shown = rows().filter((text) => text!.includes('Visit'));
  expect(shown.length).toBeLessThan(10);
  expect(screen.getByText(`${10 - shown.length} more`)).toBeTruthy();
});

test.each(['Home', 'About Family Hub'])('shows everyone’s events again after %s', async (place) => {
  await show();
  open('Our Week');
  open('Reese');
  open('Our Week');
  expect(marked()).toEqual(['Reese']);
  open(place);
  open('Our Week');
  expect(marked()).toEqual([]);
  expect(rows()).toHaveLength(7);
});

test('shows everyone’s events again after 2 minutes without a touch', async () => {
  await show();
  open('Our Week');
  open('Reese');
  fireEvent.pointerDown(document.body);
  await pass(minutes(2));
  expect(screen.getByRole('button', { current: 'page' }).textContent).toBe('Home');
  expect(rows()).toHaveLength(3);
  open('Our Week');
  expect(marked()).toEqual([]);
});

test('shows everyone’s events again once the person is removed, whoever comes next', async () => {
  await show();
  open('Our Week');
  open('Noa');
  await update({ people: [nathan, lindsey, reese, colby] });
  expect(marked()).toEqual([]);
  expect(rows()).toHaveLength(7);
  await update({ people: [nathan, lindsey, reese, colby, { ...noa, name: 'Grandma' }] });
  expect(marked()).toEqual([]);
});

test('works while the hub is unreachable, with the notice beside the legend', async () => {
  await show();
  online = false;
  await pass(minutes(6));
  open('Our Week');
  open('Reese');
  expect(rows()).toHaveLength(3);
  expect(screen.getByText('Not updating since 10:42 AM')).toBeTruthy();
  expect(legend()).toHaveLength(5);
});
