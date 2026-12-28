// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { HubState, ListedTask } from '../shared/api.ts';
import { App } from './App.tsx';
import { minutes, NOW, sampleTasks, samplePeople, sampleState } from './test-data.ts';

let state: HubState;
let online: boolean;
let refused: boolean;
/** While this is set, answers wait. */
let held: (() => void)[] | null;
const requests: string[] = [];

const withTasks = (listed: ListedTask[], exist = true, date = '2026-12-25') =>
  sampleState({ people: samplePeople(), tasks: { date, exist, listed } });
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const show = async () => {
  render(<App page={{ version: 'v1', loadedAt: Date.now() }} reload={() => {}} />);
  await pass(0);
};
const release = async () => {
  const waiting = held!;
  held = null;
  for (const answer of waiting) answer();
  await pass(0);
};
const open = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const home = () => screen.getByRole('region', { name: 'Tasks' });
const rows = (within_: HTMLElement = document.body) =>
  within(within_)
    .queryAllByRole('listitem')
    .filter((row) => row.querySelector('[aria-pressed]'));
const texts = (element?: HTMLElement) => rows(element).map((row) => row.textContent);
const isDone = (row: HTMLElement) =>
  within(row).getByRole('button').getAttribute('aria-pressed') === 'true';
const row = (text: string) => rows().find((row) => row.textContent!.includes(text))!;
const touch = (text: string) => fireEvent.click(within(row(text)).getByRole('button'));

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('fetch', async (path: string, { method }: RequestInit) => {
    if (!online) throw new TypeError('Failed to fetch');
    if (method !== 'GET') {
      requests.push(`${method} ${path}`);
      if (refused) return Response.json({ message: 'No longer on the list.' }, { status: 409 });
      const [, id] = path.match(/tasks\/(\d+)\//)!;
      state = {
        ...state,
        tasks: {
          ...state.tasks,
          listed: state.tasks.listed.map((task) =>
            task.id === Number(id) ? { ...task, done: method === 'PUT' } : task,
          ),
        },
      };
    }
    const answer = Response.json(state);
    if (held) await new Promise<void>((resolve) => held!.push(resolve));
    return answer;
  });
  requests.length = 0;
  online = true;
  refused = false;
  held = null;
  state = withTasks(sampleTasks());
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('lists on Home what is left to do first, starting with what is overdue', async () => {
  await show();
  expect(texts(home())).toEqual([
    'Take out the trashOverdue since TuesdayLindsey',
    'Make bedsMorning',
    'Feed the dogEveningNoa',
    'Water the plants',
    'Feed the dogMorningReese',
  ]);
  expect(rows().map(isDone)).toEqual([false, false, false, false, true]);
  expect(within(home()).getByText('1 of 5 done')).toBeTruthy();
});

test('says when all is done, when there is nothing to do, and nothing before there are tasks', async () => {
  state = withTasks(sampleTasks().map((task) => ({ ...task, done: true })));
  await show();
  expect(within(home()).getByText('All done')).toBeTruthy();
  state = withTasks([]);
  await pass(30_000);
  expect(within(home()).getByText('None today')).toBeTruthy();
  open('Tasks');
  expect(screen.getByRole('heading', { name: 'No tasks today' })).toBeTruthy();
  state = withTasks([], false);
  await pass(30_000);
  expect(screen.getByRole('heading', { name: 'No tasks yet' })).toBeTruthy();
  expect(screen.getByText('http://family-hub.local:5173/manage')).toBeTruthy();
  open('Home');
  expect(screen.queryByRole('region', { name: 'Tasks' })).toBeNull();
});

test('lists tasks without a due date after those for today, and under their own heading', async () => {
  const [, beds] = sampleTasks();
  const gate = { ...beds!, id: 9, name: 'Fix the gate', partOfDay: null, undated: true, dueOn: '2026-12-01' };
  state = withTasks([gate, ...sampleTasks()]);
  await show();
  expect(texts(home()).slice(-3)).toEqual(['Water the plants', 'Fix the gate', 'Feed the dogMorningReese']);
  open('Tasks');
  expect(texts(screen.getByRole('region', { name: 'No due date' }))).toEqual(['Fix the gate']);
  expect(texts(screen.getByRole('region', { name: 'Any time today' }))).not.toContain('Fix the gate');
  touch('Fix the gate');
  await pass(0);
  expect(requests).toEqual(['PUT /api/tasks/9/completions/2026-12-01']);
});

test('lists every task on its screen, by part of the day', async () => {
  await show();
  open('Tasks');
  expect(screen.getByRole('button', { current: 'page' }).textContent).toBe('Tasks');
  const parts = screen.getAllByRole('region');
  expect(parts.map((part) => part.getAttribute('aria-label'))).toEqual([
    'Morning',
    'Evening',
    'Any time today',
  ]);
  expect(parts.map(texts)).toEqual([
    ['Feed the dogReese', 'Make beds'],
    ['Feed the dogNoa'],
    ['Take out the trashOverdue since TuesdayLindsey', 'Water the plants'],
  ]);
});

test('gives a date once a weekday would be unclear', async () => {
  const [task] = sampleTasks();
  const since = (overdueSince: string, id: number) => ({ ...task!, id, done: false, overdueSince });
  state = withTasks([since('2026-12-20', 1), since('2026-12-19', 2)]);
  await show();
  expect(texts(home())).toEqual([
    'Feed the dogOverdue since SundayReese',
    'Feed the dogOverdue since December 19Reese',
  ]);
});

test('checks a task off at once, and undoes that with another touch', async () => {
  await show();
  open('Tasks');
  held = [];
  touch('trash');
  expect(isDone(row('trash'))).toBe(true);
  expect(row('trash').textContent).not.toContain('Overdue');
  expect(screen.getByText('2 of 5 done')).toBeTruthy();
  await release();
  expect(isDone(row('trash'))).toBe(true);
  touch('trash');
  expect(isDone(row('trash'))).toBe(false);
  await pass(0);
  expect(requests).toEqual([
    'PUT /api/tasks/4/completions/2026-12-22',
    'DELETE /api/tasks/4/completions/2026-12-22',
  ]);
});

test('keeps every touch when several tasks are touched quickly', async () => {
  await show();
  held = [];
  for (const name of ['trash', 'beds', 'plants']) touch(name);
  touch('beds');
  const done = () => ['trash', 'beds', 'plants'].map((name) => isDone(row(name)));
  expect(done()).toEqual([true, false, true]);
  await release();
  expect(done()).toEqual([true, false, true]);
  expect(requests).toHaveLength(4);
  expect(state.tasks.listed.filter((task) => task.done).map(({ id }) => id)).toEqual([1, 4, 5]);
});

test('keeps rows on Home in place for a while after a touch', async () => {
  await show();
  const names = () => rows().map((row) => row.querySelector('span + span > span')!.textContent);
  const before = names();
  touch('trash');
  await pass(9_000);
  expect(names()).toEqual(before);
  // Another touch starts the wait again.
  touch('plants');
  await pass(9_000);
  expect(names()).toEqual(before);
  await pass(2_000);
  expect(names()).toEqual([
    'Make beds',
    'Feed the dog',
    'Feed the dog',
    'Take out the trash',
    'Water the plants',
  ]);
});

test('goes back when the hub cannot be reached, and says so', async () => {
  await show();
  open('Tasks');
  online = false;
  touch('beds');
  await pass(0);
  expect(isDone(row('beds'))).toBe(false);
  expect(screen.getByRole('status').textContent).toBe('Task was not saved. Try again.');
});

test('says why the hub refused', async () => {
  await show();
  refused = true;
  touch('beds');
  await pass(0);
  expect(isDone(row('beds'))).toBe(false);
  expect(screen.getByRole('status').textContent).toBe('No longer on the list.');
});

test('moves to the next day’s tasks within a minute of midnight', async () => {
  vi.setSystemTime(Date.parse('2026-12-26T04:59:50Z'));
  await show();
  expect(rows()).toHaveLength(5);
  state = withTasks([{ ...sampleTasks()[1]!, dueOn: '2026-12-26' }], true, '2026-12-26');
  await pass(minutes(1));
  expect(texts(home())).toEqual(['Make bedsMorning']);
});

test('never shows yesterday’s tasks as today’s while the hub is out of reach', async () => {
  vi.setSystemTime(Date.parse('2026-12-26T04:59:00Z'));
  await show();
  online = false;
  await pass(minutes(1));
  expect(rows()).toHaveLength(0);
  expect(within(home()).getByText('Unavailable')).toBeTruthy();
  open('Tasks');
  expect(screen.getByRole('heading', { name: 'Today’s tasks are unavailable' })).toBeTruthy();
});
