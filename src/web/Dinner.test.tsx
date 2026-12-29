// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { HubState, Meal } from '../shared/api.ts';
import { App } from './App.tsx';
import { minutes, NOW, sampleCalendars, sampleState } from './test-data.ts';

const [pasta, pizza, tacos] = ['Pasta bake', 'Pizza', 'Tacos'].map((name, i) => ({
  id: i + 1,
  name,
})) as [Meal, Meal, Meal];

/** The hub's state, and what it does with each request. Answers wait while `held` is set. */
let state: HubState;
let answer: (method: string, path: string, mealId?: number) => Response;
let held: (() => void)[] | null;
const requests: string[] = [];

const plan = (date: string, meal: Meal | null) => ({
  ...state,
  dinners: [
    ...state.dinners.filter((dinner) => dinner.date !== date),
    ...(meal ? [{ date, meal }] : []),
  ],
});
const save = (method: string, path: string, mealId?: number) => {
  if (method !== 'GET') {
    const meal = method === 'PUT' ? state.meals.find(({ id }) => id === mealId)! : null;
    state = plan(path.split('/').at(-1)!, meal);
  }
  return Response.json(state);
};
const offline = () => {
  throw new TypeError('Failed to fetch');
};
const release = async () => {
  const waiting = held!;
  held = null;
  for (const answer of waiting) answer();
  await pass(0);
};

const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const show = async () => {
  render(<App page={{ version: 'v1', loadedAt: Date.now() }} reload={() => {}} />);
  await pass(0);
};
const open = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const day = (name: RegExp) => screen.getByRole('region', { name }).textContent;
const control = () => screen.getByRole('button', { name: /^Dinner/ }).textContent;
const chosen = () => screen.getByRole('button', { pressed: true }).textContent;

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    const { mealId } = JSON.parse((init.body as string | undefined) ?? '{}') as { mealId?: number };
    if (init.method !== 'GET') requests.push(`${init.method} ${path} ${mealId ?? ''}`.trim());
    // As with a real hub, what it answers depends on when it was asked.
    const response = answer(init.method!, path, mealId);
    if (held) {
      await new Promise<void>((resolve, reject) => {
        held!.push(resolve);
        init.signal!.addEventListener('abort', () => reject(new DOMException('', 'TimeoutError')));
      });
    }
    return response;
  });
  // Fake timers do not reach the real one.
  vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
    const controller = new AbortController();
    setTimeout(() => controller.abort(), ms);
    return controller.signal;
  });
  requests.length = 0;
  held = null;
  answer = save;
  state = sampleState({
    meals: [pasta, pizza, tacos],
    dinners: [{ date: '2026-12-26', meal: tacos }],
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const openSaturday = async () => {
  await show();
  open('Our Week');
  open('Open Saturday, Dec 26');
};

test('shows dinners on Our Week, last on their day', async () => {
  state.dinners.push({ date: '2026-12-27', meal: pizza });
  await show();
  expect(screen.queryByText('Tacos')).toBeNull();
  open('Our Week');
  expect(day(/Saturday/)).toMatch(/Winter tournament.*DinnerTacos$/);
  // With nothing else that day, the dinner is enough.
  expect(day(/Sunday/)).toBe('Sun 2747°38°DinnerPizza');
  expect(day(/Tuesday/)).toBe('Tue 2956°36°Nothing planned');
  expect(document.querySelectorAll('section [data-testid=dinner]')).toHaveLength(2);
});

test('shows only today’s dinner on Home, below the events, until it is cleared', async () => {
  await show();
  expect(screen.queryByTestId('dinner')).toBeNull();
  state = plan('2026-12-25', pizza);
  await pass(30_000);
  expect(day(/^Today$/)).toMatch(/Grandma’s house.*DinnerPizza$/);
  expect(screen.queryByText('Tacos')).toBeNull();
  state = plan('2026-12-25', null);
  await pass(30_000);
  expect(screen.queryByTestId('dinner')).toBeNull();
});

test('shows a dinner chosen on the display when Home is next opened', async () => {
  await show();
  open('Our Week');
  open('Open Today, Dec 25');
  open(/^Dinner/);
  open('Pasta bake');
  open('Home');
  expect(day(/^Today$/)).toMatch(/DinnerPasta bake$/);
});

test('shows the dinner on Home when nothing is left on the calendar', async () => {
  state = { ...plan('2026-12-25', pizza), events: [] };
  await show();
  expect(day(/^Today$/)).toBe('TodayNothing else todayDinnerPizza');
});

test('moves on to the new day’s dinner on Home at midnight, even without the hub', async () => {
  vi.setSystemTime(Date.parse('2026-12-26T04:59:00Z'));
  state = plan('2026-12-25', pasta);
  await show();
  expect(day(/^Today$/)).toContain('DinnerPasta bake');
  answer = offline;
  await pass(minutes(1));
  expect(day(/^Today$/)).toContain('DinnerTacos');
  expect(screen.queryByText('Pasta bake')).toBeNull();
});

test('still says that events could be missing on a day with only a dinner', async () => {
  const [family, soccer] = sampleCalendars();
  state = {
    ...state,
    events: [],
    calendars: [family!, { ...soccer!, lastUpdated: null }],
  };
  await show();
  open('Our Week');
  expect(day(/Saturday/)).toBe('Sat 2651°39°No events to showDinnerTacos');
  state = { ...state, calendars: [] };
  await pass(30_000);
  expect(day(/Saturday/)).toBe('Sat 2651°39°DinnerTacos');
});

test('chooses a dinner for a day without one', async () => {
  await show();
  open('Our Week');
  open('Open Sunday, Dec 27');
  expect(control()).toBe('DinnerNot plannedChoose');
  open(/^Dinner/);
  expect(screen.getByText('Sunday, Dec 27')).toBeTruthy();
  expect(chosen()).toBe('No dinner planned');
  open('Pizza');
  expect(screen.getByRole('heading', { name: 'Sunday' })).toBeTruthy();
  expect(control()).toBe('DinnerPizzaChange');
  await pass(0);
  expect(requests).toEqual(['PUT /api/dinners/2026-12-27 2']);
  open('Our Week');
  expect(day(/Sunday/)).toContain('DinnerPizza');
});

test('changes and clears a dinner, and goes back without changing it', async () => {
  await openSaturday();
  open(/^Dinner/);
  expect(chosen()).toBe('Tacos');
  open('Back to Saturday');
  expect(control()).toBe('DinnerTacosChange');
  open(/^Dinner/);
  open('Tacos');
  expect(control()).toBe('DinnerTacosChange');
  expect(requests).toEqual([]);
  open(/^Dinner/);
  open('Pasta bake');
  expect(control()).toBe('DinnerPasta bakeChange');
  await pass(0);
  open(/^Dinner/);
  open('No dinner planned');
  await pass(0);
  expect(control()).toBe('DinnerNot plannedChoose');
  expect(requests).toEqual(['PUT /api/dinners/2026-12-26 1', 'DELETE /api/dinners/2026-12-26']);
});

test('offers a removed meal only on the day that has it', async () => {
  state = { ...state, meals: [pasta, pizza] };
  await openSaturday();
  open(/^Dinner/);
  expect(screen.getByTestId('meals').textContent).toBe('Pasta bakePizzaTacos');
  expect(chosen()).toBe('Tacos');
  open('Our Week');
  open('Open Sunday, Dec 27');
  open(/^Dinner/);
  expect(screen.getByTestId('meals').textContent).toBe('Pasta bakePizza');
});

test('says where to add meals when there are none', async () => {
  state = { ...state, meals: [], dinners: [] };
  await openSaturday();
  open(/^Dinner/);
  expect(screen.getByText('No meals yet')).toBeTruthy();
  expect(screen.getByText('http://family-hub.local:5173/manage')).toBeTruthy();
  expect(screen.queryByText('No dinner planned')).toBeNull();
  expect(document.querySelector('a')).toBeNull();
});

const choose = (name: string) => {
  open(/^Dinner/);
  open(name);
};

test('goes back to the earlier dinner when the hub cannot be reached', async () => {
  await openSaturday();
  answer = offline;
  choose('Pizza');
  await pass(0);
  expect(control()).toBe('DinnerTacosChange');
  expect(screen.getByText('Dinner was not saved. Try again.')).toBeTruthy();
  open('Home');
  expect(screen.getByText('Dinner was not saved. Try again.')).toBeTruthy();
  await pass(10_000);
  expect(screen.queryByText('Dinner was not saved. Try again.')).toBeNull();
});

test('gives up on a hub that does not answer, within 15 seconds', async () => {
  await openSaturday();
  held = [];
  choose('Pizza');
  await pass(9_000);
  expect(control()).toBe('DinnerPizzaChange');
  // This one would wait for the first, so it is given up along with it.
  choose('Pasta bake');
  await pass(1_000);
  held = null;
  await pass(0);
  expect(control()).toBe('DinnerTacosChange');
  expect(screen.getByText('Dinner was not saved. Try again.')).toBeTruthy();
  expect(requests).toHaveLength(1);
});

test('shows what the hub has, if it saved a change without being able to say so', async () => {
  await openSaturday();
  answer = (method, path, mealId) => {
    save(method, path, mealId);
    return method === 'GET' ? Response.json(state) : offline();
  };
  choose('Pizza');
  await pass(0);
  expect(control()).toBe('DinnerPizzaChange');
});

test('says why the hub refused, and stops offering a removed meal', async () => {
  await openSaturday();
  answer = (method) => {
    state = { ...state, meals: [pasta, tacos] };
    return method === 'GET'
      ? Response.json(state)
      : Response.json({ message: 'That meal is no longer in the list.' }, { status: 409 });
  };
  choose('Pizza');
  await pass(0);
  expect(control()).toBe('DinnerTacosChange');
  expect(screen.getByText('That meal is no longer in the list.')).toBeTruthy();
  open(/^Dinner/);
  expect(screen.queryByRole('button', { name: 'Pizza' })).toBeNull();
});

test('ignores a poll that began before the touch', async () => {
  await openSaturday();
  held = [];
  await pass(30_000);
  const poll = held;
  held = null;
  choose('Pizza');
  await pass(0);
  expect(control()).toBe('DinnerPizzaChange');
  for (const answer of poll) answer();
  await pass(0);
  expect(control()).toBe('DinnerPizzaChange');
  // Polling goes on.
  state = plan('2026-12-26', pasta);
  await pass(30_000);
  expect(control()).toBe('DinnerPasta bakeChange');
});

test('keeps the last of several quick choices, and sends them in order', async () => {
  await openSaturday();
  held = [];
  choose('Pizza');
  choose('Pasta bake');
  open('Back to Our Week');
  open('Open Sunday, Dec 27');
  choose('Pizza');
  await pass(0);
  expect(requests).toHaveLength(1);
  await release();
  expect(control()).toBe('DinnerPizzaChange');
  open('Our Week');
  expect(day(/Saturday/)).toContain('DinnerPasta bake');
  expect(requests).toEqual([
    'PUT /api/dinners/2026-12-26 2',
    'PUT /api/dinners/2026-12-26 1',
    'PUT /api/dinners/2026-12-27 2',
  ]);
});

test('keeps each dinner on its date after midnight, even without the hub', async () => {
  vi.setSystemTime(Date.parse('2026-12-26T04:59:00Z'));
  state.dinners.push({ date: '2026-12-25', meal: pasta }, { date: '2027-01-01', meal: pizza });
  await show();
  open('Our Week');
  expect(day(/Today/)).toContain('DinnerPasta bake');
  expect(screen.queryByText('Pizza')).toBeNull();
  open('Open Today, Dec 25');
  open(/^Dinner/);
  answer = offline;
  fireEvent.pointerDown(document.body);
  await pass(minutes(1));
  // The day being planned is over, so the week takes its place.
  expect(day(/Today/)).toContain('DinnerTacos');
  expect(day(/Friday/)).toContain('DinnerPizza');
  expect(screen.queryByText('Pasta bake')).toBeNull();
});

test('returns home from the meals after 2 minutes, with nothing changed', async () => {
  await openSaturday();
  open(/^Dinner/);
  fireEvent.pointerDown(document.body);
  await pass(minutes(1));
  fireEvent.scroll(screen.getByTestId('meals'));
  await pass(minutes(2) - 1);
  expect(chosen()).toBe('Tacos');
  await pass(1);
  expect(screen.getByRole('button', { current: 'page' }).textContent).toBe('Home');
  expect(requests).toEqual([]);
});
