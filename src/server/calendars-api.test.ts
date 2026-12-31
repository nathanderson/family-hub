import { afterEach, beforeEach, expect, test } from 'vitest';
import type { CalendarCheck, HubState, ManageState, Refusal } from '../shared/api.ts';
import { sampleState } from '../web/test-data.ts';
import { buildApp } from './app.ts';
import { FeedError } from './calendar-feed.ts';
import { feedOf, stillFeeds, type StillFeeds } from './still-feeds.ts';
import { openStore, type Store } from './store.ts';

const FAMILY = 'https://calendar.example/secret-family/basic.ics';
const SOCCER = 'https://team.example/secret-soccer.ics';
const today = new Date().toISOString().slice(0, 10);
const event = (title: string) => ({
  key: title,
  title,
  place: null,
  allDay: true,
  start: today,
  end: '2999-01-01',
});

let store: Store;
let feeds: StillFeeds;
let log: string;
let app: ReturnType<typeof buildApp>;

beforeEach(() => {
  store = openStore(':memory:');
  store.addPerson({ name: 'Reese', color: 'lime' });
  feeds = stillFeeds({
    [FAMILY]: feedOf({ name: 'Anderson Family', occurrences: [event('Movie night')] }),
    [SOCCER]: feedOf({ occurrences: [event('Practice')] }),
  });
  log = '';
  app = buildApp({
    settings: sampleState().settings,
    weather: { latest: null },
    feeds,
    store,
    manageUrl: '',
    logger: { level: 'trace', stream: { write: (line: string) => void (log += line) } },
  });
});
afterEach(() => store.close());

const host = '192.168.1.20:8080';
let answers = '';
async function ask<T = ManageState>(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  url: string,
  payload?: unknown,
  headers = {},
) {
  const response = await app.inject({
    method,
    url,
    headers: { host, origin: `http://${host}`, ...headers },
    ...(payload !== undefined && { payload: payload as object }),
  });
  answers += response.body;
  return { status: response.statusCode, body: response.json() as T };
}
const add = (name: string, address: string, personId: number | null = null) =>
  ask('POST', '/api/calendars', { name, address, personId });
const titles = async () =>
  (await ask<HubState>('GET', '/api/state')).body.events.map(({ title }) => title);
const refusal = (status: number, message: string, field?: Refusal['field']) => ({
  status,
  body: { message, ...(field && { field }) },
});

test('checks an address without saving anything', async () => {
  const check = await ask<CalendarCheck>('POST', '/api/calendar-checks', {
    address: ` ${FAMILY.replace('https', 'webcal')} `,
  });
  expect(check).toEqual({
    status: 200,
    body: { site: 'calendar.example', feedName: 'Anderson Family' },
  });
  expect(store.calendars()).toEqual([]);
});

test('adds, changes and removes calendars, which shows at once', async () => {
  const added = await add(' Family ', FAMILY);
  expect(added.status).toBe(200);
  expect(added.body.calendars).toEqual([
    { id: 1, name: 'Family', personId: null, site: 'calendar.example', feedName: 'Anderson Family' },
  ]);
  expect((await add('Soccer', SOCCER, 1)).body.calendars[1]).toEqual({
    id: 2,
    name: 'Soccer',
    personId: 1,
    site: 'team.example',
    feedName: null,
  });
  expect(await titles()).toEqual(['Movie night', 'Practice']);

  // Neither a new name nor a new person needs the calendar's site.
  feeds.retrieved.length = 0;
  feeds.answers.clear();
  const renamed = await ask('PUT', '/api/calendars/1', { name: 'FAMILY', personId: 1 });
  expect(renamed.body.calendars[0]).toMatchObject({ id: 1, name: 'FAMILY', personId: 1 });
  expect(feeds.retrieved).toEqual([]);
  expect(await titles()).toEqual(['Movie night', 'Practice']);
  const { body } = await ask<HubState>('GET', '/api/state');
  expect(body.calendars.map(({ name }) => name)).toEqual(['FAMILY', 'Soccer']);
  expect(body.events.map(({ people }) => people)).toEqual([[1], [1]]);

  feeds.answers.set('https://new.example/', feedOf({ occurrences: [event('Concert')] }));
  const replaced = await ask('PUT', '/api/calendars/1', {
    name: 'FAMILY',
    personId: 1,
    address: 'https://new.example/',
  });
  expect(replaced.body.calendars.map(({ id, site }) => [id, site])).toEqual([
    [1, 'new.example'],
    [2, 'team.example'],
  ]);
  expect(await titles()).toEqual(['Concert', 'Practice']);

  for (let i = 0; i < 2; i++) {
    const { status, body } = await ask('DELETE', '/api/calendars/1');
    expect([status, body.calendars.map(({ name }) => name)]).toEqual([200, ['Soccer']]);
  }
  expect(feeds.get(1)).toBeUndefined();
  expect(await titles()).toEqual(['Practice']);
  const health = (await app.inject('/api/health')).json();
  expect(health.calendars).toEqual([{ name: 'Soccer', lastRetrievedAt: expect.any(String) }]);
});

test('keeps an event that is on another calendar when one is removed', async () => {
  feeds.answers.set(SOCCER, feedOf({ occurrences: [event('Movie night')] }));
  await add('Family', FAMILY);
  await add('Soccer', SOCCER);
  await ask('DELETE', '/api/calendars/1');
  expect(await titles()).toEqual(['Movie night']);
});

test.each([
  [{ name: ' ' }, 'name', 'Enter a name for the calendar.'],
  [{ name: 'x'.repeat(41) }, 'name', 'Shorten the name to 40 characters. It has 41.'],
  [{ name: 'soccer' }, 'name', 'Soccer is already in the list.'],
  [{ address: ' ' }, 'address', 'Enter the calendar’s address.'],
  [{ address: 7 }, 'address', 'Enter the calendar’s address.'],
  [{ address: 'secret' }, 'address', 'That isn’t a web address.'],
  [{ address: 'file:///secret' }, 'address', 'That isn’t a web address.'],
  [{ address: `https://a.example/${'secret'.repeat(400)}` }, 'address', 'That isn’t a web address.'],
  [{ address: 'https://nowhere.example/secret' }, 'address', 'The calendar’s site didn’t answer.'],
])('names the entry to correct in %j', async (change, field, message) => {
  await add('Family', FAMILY);
  await add('Soccer', SOCCER);
  const before = store.calendars();
  const body = { name: 'New', address: FAMILY, personId: null, ...change };
  for (const [method, url] of [['POST', '/api/calendars'], ['PUT', '/api/calendars/1']] as const) {
    const answer = await ask<Refusal>(method, url, body);
    expect(answer).toEqual({
      status: 400,
      body: { field, message: expect.stringContaining(message) },
    });
  }
  expect(store.calendars()).toEqual(before);
  expect(await titles()).toEqual(['Movie night', 'Practice']);
  expect(answers + log).not.toMatch(/secret/);
});

test.each([
  ['refused', 'didn’t accept the address'],
  ['not a calendar', 'Secret address in iCal format'],
  ['too large', 'up to 10 MB'],
] as const)('explains an address that is %s', async (problem, message) => {
  feeds.retrieve = async () => {
    throw new FeedError(problem, 'reason for the log');
  };
  for (const url of ['/api/calendar-checks', '/api/calendars']) {
    const answer = await ask<Refusal>('POST', url, { name: 'A', address: FAMILY, personId: null });
    expect(answer).toMatchObject({ status: 400, body: { field: 'address' } });
    expect(answer.body.message).toContain(message);
  }
  expect(log).toContain('reason for the log');
});

test('checks again after waiting for the calendar', async () => {
  await add('Family', FAMILY);
  const meanwhile = async (change: () => void, request: () => Promise<unknown>) => {
    const { retrieve } = feeds;
    feeds.retrieve = async (url) => (change(), retrieve(url));
    const answer = await request();
    feeds.retrieve = retrieve;
    return answer;
  };
  const other = { name: 'Soccer', url: 'https://other.example/', personId: null };
  expect(await meanwhile(() => store.addCalendar(other), () => add('SOCCER', SOCCER))).toEqual(
    refusal(400, 'Soccer is already in the list.', 'name'),
  );
  const gone = refusal(409, 'That person is no longer in the list.', 'person');
  expect(await meanwhile(() => store.removePerson(1, today), () => add('Team', SOCCER, 1))).toEqual(gone);
  expect(store.calendars()).toHaveLength(2);
  const change = { name: 'Family', address: SOCCER, personId: null };
  expect(
    await meanwhile(() => store.removeCalendar(1), () => ask('PUT', '/api/calendars/1', change)),
  ).toEqual(refusal(404, 'That calendar is no longer in the list.'));
  expect(store.calendars()).toHaveLength(1);
});

test('refuses a person or a calendar that is not there', async () => {
  await add('Family', FAMILY);
  for (const personId of [2, '1', undefined]) {
    expect((await ask('PUT', '/api/calendars/1', { name: 'Family', personId })).status).toBe(409);
  }
  expect((await ask('PUT', '/api/calendars/9', { name: 'Other', personId: null })).status).toBe(404);
  expect(store.calendars()).toHaveLength(1);
});

test('refuses every change that another website asks for', async () => {
  await add('Family', FAMILY);
  const before = store.calendars();
  feeds.retrieved.length = 0;
  const body = { name: 'Spam', address: SOCCER, personId: null };
  for (const [method, url] of [
    ['POST', '/api/calendar-checks'],
    ['POST', '/api/calendars'],
    ['PUT', '/api/calendars/1'],
    ['DELETE', '/api/calendars/1'],
  ] as const) {
    expect((await ask(method, url, body, { origin: 'https://example.com' })).status).toBe(403);
  }
  expect(store.calendars()).toEqual(before);
  expect(feeds.retrieved).toEqual([]);
});

test('never repeats an address, whether it is right, wrong or cannot be read', async () => {
  answers = '';
  await add('Family', FAMILY);
  await add('Soccer', 'https://nowhere.example/secret');
  await ask('POST', '/api/calendar-checks', { address: 'https://nowhere.example/secret' });
  const broken = await ask<Refusal>('POST', '/api/calendars', `"${FAMILY}`, {
    'content-type': 'application/json',
  });
  expect(broken).toEqual(refusal(400, 'The hub couldn’t read that request.'));
  feeds.retrieve = async () => { throw new Error('unexpected'); };
  expect((await add('Other', FAMILY)).status).toBe(500);
  for (const url of ['/api/manage', '/api/state', '/api/health']) await ask('GET', url);
  expect(log).toContain('ENOTFOUND');
  expect(log + answers).not.toMatch(/secret|nowhere/);
});
