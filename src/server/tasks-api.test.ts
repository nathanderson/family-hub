import type { InjectOptions } from 'fastify';
import { afterEach, expect, test, vi } from 'vitest';
import { sampleState } from '../web/test-data.ts';
import { buildApp } from './app.ts';
import { stillFeeds } from './still-feeds.ts';
import { openStore } from './store.ts';

const build = () =>
  buildApp({
    settings: sampleState().settings,
    weather: { latest: null },
    feeds: stillFeeds(),
    store: openStore(':memory:'),
    manageUrl: '',
  });

/** Sends a change as the hub's own pages do. */
const host = '192.168.1.20:8080';
const send = (app: ReturnType<typeof build>, { headers, ...options }: InjectOptions) =>
  app.inject({
    ...options,
    headers: { host, origin: `http://${host}`, ...headers },
  });

afterEach(() => {
  vi.useRealTimers();
});

/** Sets the date in New York, at noon. */
const onDate = (date: string) => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.parse(`${date}T17:00:00Z`) });
};

const trash = {
  name: 'Trash',
  personIds: [],
  partOfDay: null,
  schedule: { every: 'week', weeks: 1, on: ['tue'] },
  carryOver: true,
};

test('lists tasks that are due, checks them off and undoes that, as often as asked', async () => {
  onDate('2026-12-28');
  const app = build();
  const listed = async () => (await app.inject('/api/state')).json().tasks;
  expect(await listed()).toEqual({
    date: '2026-12-28',
    exist: false,
    listed: [],
  });
  await send(app, { method: 'POST', url: '/api/tasks', payload: trash });
  expect(await listed()).toEqual({
    date: '2026-12-28',
    exist: true,
    listed: [],
  });

  onDate('2026-12-29');
  const row = {
    id: 1,
    name: 'Trash',
    personId: null,
    partOfDay: null,
    dueOn: '2026-12-29',
    undated: false,
  };
  expect((await listed()).listed).toEqual([{ ...row, overdueSince: null, done: false }]);
  const url = '/api/tasks/1/completions/2026-12-29';
  for (const [method, done] of [
    ['PUT', true],
    ['PUT', true],
    ['DELETE', false],
    ['DELETE', false],
  ] as const) {
    const answer = await send(app, { method, url });
    expect(answer.statusCode).toBe(200);
    expect(answer.json().tasks.listed).toEqual([{ ...row, overdueSince: null, done }]);
  }
});

test('clears every missed day of a task at once, and brings them back when undone', async () => {
  onDate('2026-12-28');
  const app = build();
  await send(app, { method: 'POST', url: '/api/tasks', payload: trash });
  onDate('2027-01-07');
  const overdue = {
    dueOn: '2027-01-05',
    overdueSince: '2026-12-29',
    done: false,
  };
  const [task] = (await app.inject('/api/state')).json().tasks.listed;
  expect(task).toMatchObject(overdue);
  const url = '/api/tasks/1/completions/2027-01-05';
  const done = await send(app, { method: 'PUT', url });
  expect(done.json().tasks.listed).toMatchObject([{ overdueSince: null, done: true }]);
  const undone = await send(app, { method: 'DELETE', url });
  expect(undone.json().tasks.listed).toMatchObject([overdue]);
  await send(app, { method: 'PUT', url });
  onDate('2027-01-08');
  expect((await app.inject('/api/state')).json().tasks.listed).toEqual([]);
});

test('keeps a task without a due date until it is done, then drops it from both pages', async () => {
  onDate('2026-12-28');
  const app = build();
  const payload = { name: 'Fix the gate', personIds: [], schedule: { every: 'undated' } };
  expect((await send(app, { method: 'POST', url: '/api/tasks', payload })).statusCode).toBe(200);
  const listed = async () => (await app.inject('/api/state')).json().tasks.listed;
  const managed = async () => (await app.inject('/api/manage')).json().tasks.length;
  onDate('2027-03-01');
  const row = { dueOn: '2026-12-28', undated: true, overdueSince: null };
  expect(await listed()).toMatchObject([{ ...row, done: false }]);
  const url = '/api/tasks/1/completions/2026-12-28';
  await send(app, { method: 'PUT', url });
  expect(await listed()).toMatchObject([{ ...row, done: true }]);
  await send(app, { method: 'DELETE', url });
  expect(await listed()).toMatchObject([{ ...row, done: false }]);
  await send(app, { method: 'PUT', url });
  expect(await managed()).toBe(1);
  onDate('2027-03-02');
  expect(await listed()).toEqual([]);
  expect(await managed()).toBe(0);
});

test('uses the date at home, not in UTC', async () => {
  vi.useFakeTimers({
    toFake: ['Date'],
    now: Date.parse('2026-12-29T03:00:00Z'),
  });
  expect((await build().inject('/api/state')).json().tasks.date).toBe('2026-12-28');
});

test('refuses to check off what is not listed', async () => {
  onDate('2026-12-29');
  const app = build();
  await send(app, { method: 'POST', url: '/api/tasks', payload: trash });
  for (const path of [
    '1/completions/2026-12-28',
    '1/completions/2027-01-05',
    '1/completions/x',
    '2/completions/2026-12-29',
  ]) {
    for (const method of ['PUT', 'DELETE'] as const) {
      const answer = await send(app, { method, url: `/api/tasks/${path}` });
      expect(answer.statusCode).toBe(409);
      expect(answer.json().message).toContain('today’s list');
    }
  }
});

test('adds, changes and removes tasks, and says which entry is wrong', async () => {
  onDate('2026-12-28');
  const app = build();
  await send(app, {
    method: 'POST',
    url: '/api/people',
    payload: { name: 'Reese', color: 'lime' },
  });
  const added = await send(app, {
    method: 'POST',
    url: '/api/tasks',
    payload: { ...trash, personIds: [1] },
  });
  const task = {
    ...trash,
    id: 1,
    personIds: [1],
    turns: null,
    turnsFrom: '2026-12-29',
    startsOn: '2026-12-28',
  };
  expect(added.json()).toMatchObject({ today: '2026-12-28', tasks: [task] });

  const change = (payload: object, id = 1) =>
    send(app, {
      method: 'PUT',
      url: `/api/tasks/${id}`,
      payload: { ...trash, ...payload },
    });
  expect((await change({ name: 'Bins' })).json().tasks).toEqual([
    { ...task, name: 'Bins', personIds: [] },
  ]);
  const noDay = { schedule: { every: 'week', weeks: 1, on: [] } };
  for (const [payload, field] of [
    [{ name: '' }, 'name'],
    [{ personIds: [5] }, 'person'],
    [{ personIds: [1], turns: 'week' }, 'person'],
    [noDay, 'days'],
  ] as const) {
    for (const answer of [
      await change(payload),
      await send(app, {
        method: 'POST',
        url: '/api/tasks',
        payload: { ...trash, ...payload },
      }),
    ]) {
      expect(answer.statusCode).toBe(400);
      expect(answer.json()).toEqual({ field, message: expect.any(String) });
    }
  }
  expect((await change({}, 9)).statusCode).toBe(404);
  for (let i = 0; i < 2; i++) {
    const removed = await send(app, { method: 'DELETE', url: '/api/tasks/1' });
    expect(removed.json().tasks).toEqual([]);
  }
});

test('refuses changes to tasks from other websites', async () => {
  onDate('2026-12-29');
  const app = build();
  await send(app, { method: 'POST', url: '/api/tasks', payload: trash });
  const headers = { origin: 'https://example.com' };
  for (const [method, url] of [
    ['POST', '/api/tasks'],
    ['PUT', '/api/tasks/1'],
    ['DELETE', '/api/tasks/1'],
    ['PUT', '/api/tasks/1/completions/2026-12-29'],
  ] as const) {
    expect((await send(app, { method, url, headers, payload: trash })).statusCode).toBe(403);
  }
  expect((await app.inject('/api/state')).json().tasks.listed).toMatchObject([{ done: false }]);
});

test('passes a daily task to the next person every week, on the display and the phone', async () => {
  onDate('2026-12-28');
  const app = build();
  for (const [name, color] of [
    ['Reese', 'lime'],
    ['Colby', 'green'],
    ['Noa', 'violet'],
  ]) {
    await send(app, { method: 'POST', url: '/api/people', payload: { name, color } });
  }
  const dog = {
    ...trash,
    name: 'Feed the dog',
    schedule: { every: 'day' },
    carryOver: false,
    personIds: [1, 2, 3],
    turns: 'week',
  };
  await send(app, { method: 'POST', url: '/api/tasks', payload: dog });
  const onDisplay = async () => (await app.inject('/api/state')).json().tasks.listed[0].personId;
  const onPhone = async () => (await app.inject('/api/manage')).json().tasks[0].personIds;
  for (const [date, order] of [
    ['2027-01-02', [1, 2, 3]],
    ['2027-01-03', [2, 3, 1]],
    ['2027-01-10', [3, 1, 2]],
    ['2027-01-17', [1, 2, 3]],
    ['2027-01-24', [2, 3, 1]],
  ] as const) {
    onDate(date);
    expect([await onDisplay(), await onPhone()]).toEqual([order[0], order]);
  }

  // Changing the name leaves the turns as they are.
  const payload = { ...dog, name: 'Feed Rex', personIds: [2, 3, 1] };
  await send(app, { method: 'PUT', url: '/api/tasks/1', payload });
  onDate('2027-01-31');
  expect(await onDisplay()).toBe(3);

  await send(app, { method: 'DELETE', url: '/api/people/3' });
  expect(await onPhone()).toEqual([1, 2]);
});

test('leaves a missed task with whoever missed it, also once it is done', async () => {
  onDate('2026-12-28');
  const app = build();
  for (const [name, color] of [
    ['Reese', 'lime'],
    ['Colby', 'green'],
  ]) {
    await send(app, { method: 'POST', url: '/api/people', payload: { name, color } });
  }
  const payload = { ...trash, personIds: [1, 2], turns: 'time' };
  await send(app, { method: 'POST', url: '/api/tasks', payload });
  onDate('2027-01-05');
  const listed = async () => (await app.inject('/api/state')).json().tasks.listed;
  expect(await listed()).toMatchObject([{ personId: 1, overdueSince: '2026-12-29' }]);
  const url = '/api/tasks/1/completions/2027-01-05';
  const done = await send(app, { method: 'PUT', url });
  expect(done.json().tasks.listed).toMatchObject([{ personId: 1, done: true }]);
  await send(app, { method: 'DELETE', url });
  expect(await listed()).toMatchObject([{ personId: 1, overdueSince: '2026-12-29' }]);
});
