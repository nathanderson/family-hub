import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { HubState, ManageState, Meal, Refusal } from '../shared/api.ts';
import { sampleState } from '../web/test-data.ts';
import { buildApp } from './app.ts';
import { stillFeeds } from './still-feeds.ts';
import { openStore, type Store } from './store.ts';

let store: Store;
let app: ReturnType<typeof buildApp>;

beforeEach(() => {
  // 11:30 PM on Friday, December 25 in New York, and already Saturday in most of the world.
  vi.useFakeTimers({
    now: Date.parse('2026-12-26T04:30:00Z'),
    toFake: ['Date'],
  });
  store = openStore(':memory:');
  app = buildApp({
    settings: sampleState().settings,
    weather: { latest: null },
    feeds: stillFeeds(),
    store,
    manageUrl: '',
  });
});
afterEach(() => {
  vi.useRealTimers();
  store.close();
});

const host = '192.168.1.20:8080';
async function ask<T>(method: 'POST' | 'PUT' | 'DELETE', url: string, payload?: unknown, headers = {}) {
  const response = await app.inject({
    method,
    url,
    headers: { host, origin: `http://${host}`, ...headers },
    ...(payload !== undefined && { payload: payload as object }),
  });
  return { status: response.statusCode, body: response.json() as T };
}
async function add(name: string): Promise<Meal> {
  const { body } = await ask<ManageState>('POST', '/api/meals', { name });
  return body.meals.find((meal) => meal.name === name)!;
}
const state = async () => (await app.inject('/api/state')).json() as HubState;
const dinner = (date: string) => `/api/dinners/${date}`;

test('sets, changes and clears a dinner, and can repeat each', async () => {
  const [tacos, pizza] = [await add('Tacos'), await add('Pizza')];
  for (const meal of [tacos, pizza, pizza]) {
    const { status, body } = await ask<HubState>('PUT', dinner('2026-12-27'), {
      mealId: meal.id,
    });
    expect(status).toBe(200);
    expect(body.dinners).toEqual([{ date: '2026-12-27', meal }]);
    expect(body).toEqual(await state());
  }
  for (let i = 0; i < 2; i++) {
    const { status, body } = await ask<HubState>('DELETE', dinner('2026-12-27'));
    expect(status).toBe(200);
    expect(body.dinners).toEqual([]);
  }
});

test('takes only the days of the week, in the time zone of the household', async () => {
  const { id: mealId } = await add('Tacos');
  const statuses = async (dates: string[]) =>
    Promise.all(dates.map(async (date) => (await ask('PUT', dinner(date), { mealId })).status));
  expect(await statuses(['2026-12-25', '2026-12-31'])).toEqual([200, 200]);
  expect(await statuses(['2026-12-24', '2027-01-01', '2026-13-01', 'today'])).toEqual([
    409, 409, 409, 409,
  ]);
  expect((await ask('DELETE', dinner('2026-12-24'))).status).toBe(409);

  vi.setSystemTime(Date.parse('2026-12-26T05:00:00Z'));
  expect(await statuses(['2026-12-25', '2027-01-01'])).toEqual([409, 200]);
  expect((await state()).dinners.map(({ date }) => date)).toEqual(['2026-12-31', '2027-01-01']);
});

test('sends the day after the week too, for just after midnight', async () => {
  const { id } = await add('Tacos');
  store.setDinner('2027-01-01', id);
  store.setDinner('2027-01-02', id);
  expect((await state()).dinners.map(({ date }) => date)).toEqual(['2027-01-01']);
});

test('refuses a meal that is not listed, unless the day already has it', async () => {
  const tacos = await add('Tacos');
  await ask('PUT', dinner('2026-12-27'), { mealId: tacos.id });
  const { status, body } = await ask<ManageState>('DELETE', `/api/meals/${tacos.id}`);
  expect([status, body.meals]).toEqual([200, []]);
  expect((await state()).dinners).toEqual([{ date: '2026-12-27', meal: tacos }]);
  expect(await ask('PUT', dinner('2026-12-28'), { mealId: tacos.id })).toEqual({
    status: 409,
    body: { message: 'That meal is no longer in the list.' },
  });
  expect((await ask('PUT', dinner('2026-12-27'), { mealId: tacos.id })).status).toBe(200);
  for (const payload of [{}, { mealId: '1' }, { mealId: null }, []]) {
    expect((await ask('PUT', dinner('2026-12-28'), payload)).status).toBe(409);
  }
});

test('adds, renames and removes meals, in order', async () => {
  await add('Tacos');
  const pizza = await add('pizza');
  await add('Burgers');
  const renamed = await ask<ManageState>('PUT', `/api/meals/${pizza.id}`, { name: ' Veggie  pizza ' });
  expect(renamed.body.meals.map(({ name }) => name)).toEqual(['Burgers', 'Tacos', 'Veggie pizza']);
  expect((await ask('PUT', `/api/meals/${pizza.id}`, { name: 'VEGGIE pizza' })).status).toBe(200);
  for (let i = 0; i < 2; i++) {
    const { status, body } = await ask<ManageState>('DELETE', `/api/meals/${pizza.id}`);
    expect(status).toBe(200);
    expect(body.meals.map(({ name }) => name)).toEqual(['Burgers', 'Tacos']);
  }
  expect(await ask('PUT', `/api/meals/${pizza.id}`, { name: 'Pizza' })).toEqual({
    status: 404,
    body: { message: 'That meal is no longer in the list.' },
  });
  expect((await app.inject('/api/manage')).json()).toEqual({
    meals: (await state()).meals,
    people: [],
    calendars: [],
    tasks: [],
    today: '2026-12-25',
  });
});

test.each([
  [{ name: '' }, 'Enter a name'],
  [{ name: 7 }, 'Enter a name'],
  [{}, 'Enter a name'],
  [undefined, 'Enter a name'],
  [{ name: 'x'.repeat(61) }, 'Shorten the name'],
  [{ name: 'tacos' }, 'Tacos is already in the list'],
])('names the entry to correct in %j', async (payload, message) => {
  await add('Tacos');
  const { id } = await add('Pizza');
  for (const [method, url] of [['POST', '/api/meals'], ['PUT', `/api/meals/${id}`]] as const) {
    const { status, body } = await ask<Refusal>(method, url, payload);
    expect(status).toBe(400);
    expect(body).toEqual({
      message: expect.stringContaining(message),
      field: 'name',
    });
  }
  expect(store.meals().map(({ name }) => name)).toEqual(['Pizza', 'Tacos']);
});

test('refuses every change that another website asks for', async () => {
  const { id } = await add('Tacos');
  store.setDinner('2026-12-25', id);
  const before = await state();
  for (const headers of [
    { origin: 'https://example.com' },
    { origin: 'null' },
    { host: 'example.com', origin: 'http://example.com' },
  ]) {
    expect((await ask('POST', '/api/meals', { name: 'Spam' }, headers)).status).toBe(403);
    expect((await ask('PUT', `/api/meals/${id}`, { name: 'Spam' }, headers)).status).toBe(403);
    expect((await ask('DELETE', `/api/meals/${id}`, undefined, headers)).status).toBe(403);
    expect((await ask('PUT', dinner('2026-12-26'), { mealId: id }, headers)).status).toBe(403);
    expect((await ask('DELETE', dinner('2026-12-25'), undefined, headers)).status).toBe(403);
  }
  expect((await app.inject({ method: 'DELETE', url: `/api/meals/${id}` })).statusCode).toBe(403);
  expect(await state()).toEqual(before);
});
