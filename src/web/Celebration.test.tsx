// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { HubState, ListedTask } from '../shared/api.ts';
import { App } from './App.tsx';
import { NOW, samplePeople, sampleState, sampleTasks } from './test-data.ts';

const broken = vi.hoisted(() => ({ dog: false }));
vi.mock('./Dog.tsx', () => ({
  loadDog() {},
  Dog: ({ isStill }: { isStill: boolean }) => {
    if (broken.dog) throw new Error('No dog');
    return <div data-testid="dog" data-still={isStill} />;
  },
}));

let state: HubState;
let online: boolean;
let isCalm: boolean;
/** Pieces of confetti drawn so far. */
let drawn: number;
let getContext: () => unknown;

/** In steps, because React only shows what changed, and sets the next timer, after each. */
const pass = async (ms: number) => {
  for (let done = 0; done <= ms; done += 100) {
    await act(() => vi.advanceTimersByTimeAsync(Math.min(100, ms - done)));
  }
};
const show = async () => {
  render(<App page={{ version: 'v1', loadedAt: Date.now() }} reload={() => {}} />);
  await pass(0);
};
const open = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const taskButton = (text: string) =>
  screen.getAllByRole('button').find((button) => button.hasAttribute('aria-pressed') && button.textContent!.includes(text))!;
const touch = (text: string) => fireEvent.click(taskButton(text));
const isDone = (text: string) => taskButton(text).getAttribute('aria-pressed') === 'true';
const celebration = () => screen.queryByTestId('celebration');
const performance = () => celebration()?.querySelector('[data-performance]')?.getAttribute('data-performance');
const list = (listed: ListedTask[]) =>
  sampleState({ people: samplePeople(), tasks: { date: '2026-12-25', exist: true, listed } });
const allDoneBut = (...names: string[]) =>
  sampleTasks().map((task) => ({ ...task, done: !names.some((name) => task.name.includes(name)) }));

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: isCalm }));
  vi.stubGlobal('fetch', async (path: string, { method }: RequestInit) => {
    if (!online) throw new TypeError('Failed to fetch');
    const id = Number(path.match(/tasks\/(\d+)\//)?.[1]);
    const listed = state.tasks.listed.map((task) =>
      task.id === id ? { ...task, done: method === 'PUT' } : task,
    );
    state = { ...state, tasks: { ...state.tasks, listed } };
    return Response.json(state);
  });
  broken.dog = false;
  online = true;
  isCalm = false;
  drawn = 0;
  const count = () => void drawn++;
  getContext = () => ({
    canvas: { width: 1080, height: 1920 },
    resetTransform() {},
    clearRect() {},
    setTransform() {},
    beginPath() {},
    arc() {},
    fill: count,
    fillRect: count,
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => getContext()) as never);
  state = list(sampleTasks());
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test.each(['Home', 'Tasks'])('celebrates a task done on %s at once, and is gone in time', async (name) => {
  await show();
  open(name);
  touch('trash');
  expect(performance()).toBeTruthy();
  expect(performance()).not.toBe('jumps');
  await pass(1_000);
  expect(drawn).toBeGreaterThan(0);
  await pass(3_000);
  expect(celebration()).toBeNull();
  const before = drawn;
  await pass(1_000);
  expect(drawn).toBe(before);
});

test('does not celebrate what was done before it loaded or on another display', async () => {
  state = list(allDoneBut('trash'));
  await show();
  expect(celebration()).toBeNull();
  state = list(allDoneBut());
  await pass(30_000);
  expect(isDone('trash')).toBe(true);
  expect(celebration()).toBeNull();
});

test('stops at once when a task is undone, and does not celebrate that', async () => {
  await show();
  touch('trash');
  await pass(500);
  touch('trash');
  expect(isDone('trash')).toBe(false);
  expect(celebration()).toBeNull();
  await pass(5_000);
  expect(celebration()).toBeNull();
});

test('gives the finale for the last task, also in the middle of a performance', async () => {
  state = list(allDoneBut('trash', 'plants'));
  await show();
  touch('trash');
  expect(performance()).not.toBe('jumps');
  await pass(500);
  touch('plants');
  expect(performance()).toBe('jumps');
  await pass(4_000);
  expect(performance()).toBe('jumps');
  await pass(2_000);
  expect(celebration()).toBeNull();
});

test('gives a different performance each time, and the finale at the end', async () => {
  await show();
  const seen: (string | null | undefined)[] = [];
  for (const name of ['trash', 'beds', 'plants', 'Evening']) {
    touch(name);
    seen.push(performance());
    await pass(6_000);
  }
  expect(seen[1]).not.toBe(seen[0]);
  expect(seen[2]).not.toBe(seen[1]);
  expect(seen.slice(0, 3)).not.toContain('jumps');
  expect(seen[3]).toBe('jumps');
});

test('keeps the finale for when tasks without a due date are done as well', async () => {
  const listed = allDoneBut('trash', 'plants').map((task) =>
    task.name.includes('plants') ? { ...task, undated: true, partOfDay: null } : task,
  );
  state = list(listed);
  await show();
  touch('trash');
  expect(performance()).not.toBe('jumps');
});

test('adds confetti for tasks done quickly, without starting the dog again', async () => {
  await show();
  touch('trash');
  const dog = screen.getByTestId('dog');
  await pass(1_000);
  touch('beds');
  await pass(1_000);
  touch('plants');
  expect(screen.getByTestId('dog')).toBe(dog);
  // Two seconds in, so any of the performances is over after two more.
  await pass(2_000);
  expect(screen.queryByTestId('dog')).toBeNull();
  expect(celebration()).toBeTruthy();
  await pass(3_000);
  expect(celebration()).toBeNull();
  expect(['trash', 'beds', 'plants'].map(isDone)).toEqual([true, true, true]);
});

test('goes on when another screen is opened', async () => {
  await show();
  touch('trash');
  const dog = screen.getByTestId('dog');
  open('Our Week');
  expect(screen.getByRole('button', { current: 'page' }).textContent).toBe('Our Week');
  expect(screen.getByTestId('dog')).toBe(dog);
});

test('leaves the message about a task that was not saved alone', async () => {
  await show();
  online = false;
  touch('trash');
  expect(celebration()).toBeTruthy();
  await pass(100);
  expect(isDone('trash')).toBe(false);
  expect(within(screen.getByRole('status')).getByText(/Task was not saved/)).toBeTruthy();
});

test('shows the dog still and without confetti when less motion is wanted', async () => {
  isCalm = true;
  await show();
  touch('trash');
  expect(screen.getByTestId('dog').dataset.still).toBe('true');
  await pass(2_900);
  expect(screen.getByTestId('dog')).toBeTruthy();
  expect(drawn).toBe(0);
  await pass(1_100);
  expect(celebration()).toBeNull();
});

test('marks the task done and keeps the display when the dog fails', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await show();
  broken.dog = true;
  touch('trash');
  await pass(100);
  expect(celebration()).toBeNull();
  expect(isDone('trash')).toBe(true);
  expect(screen.queryByText('Something went wrong')).toBeNull();
  // The next one has another chance.
  await pass(5_000);
  broken.dog = false;
  touch('beds');
  expect(celebration()).toBeTruthy();
});

test.each([
  ['there is no canvas', () => null],
  ['a canvas cannot be had', () => { throw new Error('No canvas'); }],
  ['drawing fails', () => ({ canvas: {}, resetTransform() { throw new Error('Cannot draw'); } })],
])('performs without confetti when %s', async (_, failing) => {
  getContext = failing;
  await show();
  touch('trash');
  await pass(1_000);
  expect(screen.getByTestId('dog')).toBeTruthy();
  expect(isDone('trash')).toBe(true);
  expect(drawn).toBe(0);
});
