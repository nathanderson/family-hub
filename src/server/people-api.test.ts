import { afterEach, beforeEach, expect, test } from 'vitest';
import type { ManageState, Refusal } from '../shared/api.ts';
import { sampleState } from '../web/test-data.ts';
import { buildApp } from './app.ts';
import { stillFeeds } from './still-feeds.ts';
import { openStore, type Store } from './store.ts';

let store: Store;
let app: ReturnType<typeof buildApp>;

beforeEach(() => {
  store = openStore(':memory:');
  app = buildApp({
    settings: sampleState().settings,
    weather: { latest: null },
    feeds: stillFeeds(),
    store,
    manageUrl: '',
  });
});
afterEach(() => store.close());

const host = '192.168.1.20:8080';
async function ask<T = ManageState>(
  method: 'POST' | 'PUT' | 'DELETE',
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
  return { status: response.statusCode, body: response.json() as T };
}
const manage = async () => (await app.inject('/api/manage')).json() as ManageState;

test('adds, changes and removes people', async () => {
  await ask('POST', '/api/people', { name: ' Reese ', color: 'lime' });
  const added = await ask('POST', '/api/people', { name: 'Colby', color: 'green' });
  expect(added).toEqual({ status: 200, body: await manage() });
  expect(added.body.people).toEqual([
    { id: 1, name: 'Reese', color: 'lime' },
    { id: 2, name: 'Colby', color: 'green' },
  ]);
  for (let i = 0; i < 2; i++) {
    const { status, body } = await ask('PUT', '/api/people/1', { name: 'REESE', color: 'pink' });
    expect(status).toBe(200);
    expect(body.people[0]).toEqual({ id: 1, name: 'REESE', color: 'pink' });
  }
  for (let i = 0; i < 2; i++) {
    const { status, body } = await ask('DELETE', '/api/people/1');
    expect([status, body.people.map(({ name }) => name)]).toEqual([200, ['Colby']]);
  }
  expect(await ask('PUT', '/api/people/1', { name: 'Reese', color: 'lime' })).toEqual({
    status: 404,
    body: { message: 'That person is no longer in the list.' },
  });
});

test.each([
  [undefined, 'name', 'Enter a name for the person.'],
  [{ name: ' ', color: 'teal' }, 'name', 'Enter a name for the person.'],
  [{ name: 'x'.repeat(31), color: 'teal' }, 'name', 'Shorten the name to 30 characters. It has 31.'],
  [{ name: 'reese', color: 'teal' }, 'name', 'Reese is already in the list.'],
  [{ name: 'Noa' }, 'color', 'Choose a color.'],
  [{ name: 'Noa', color: 'red' }, 'color', 'Choose a color.'],
  [{ name: 'Noa', color: 'lime' }, 'color', 'Lime is Reese’s now. Choose another color.'],
])('names the entry to correct in %j', async (payload, field, message) => {
  store.addPerson({ name: 'Reese', color: 'lime' });
  store.addPerson({ name: 'Colby', color: 'green' });
  const before = store.people();
  for (const [method, url] of [['POST', '/api/people'], ['PUT', '/api/people/2']] as const) {
    const answer = await ask<Refusal>(method, url, payload);
    expect(answer).toEqual({ status: 400, body: { message, field } });
  }
  expect(store.people()).toEqual(before);
});

test('has no room for a seventh person, but can still change the six', async () => {
  const colors = ['coral', 'lime', 'green', 'teal', 'violet', 'pink'];
  for (const [i, color] of colors.entries()) {
    expect((await ask('POST', '/api/people', { name: `P${i}`, color })).status).toBe(200);
  }
  const seventh = await ask<Refusal>('POST', '/api/people', { name: 'P6', color: 'pink' });
  expect(seventh.status).toBe(400);
  expect(seventh.body.message).toContain('The list is full');
  expect((await ask('PUT', '/api/people/6', { name: 'Noa', color: 'pink' })).status).toBe(200);
});

test('refuses every change that another website asks for', async () => {
  store.addPerson({ name: 'Reese', color: 'lime' });
  const before = await manage();
  const elsewhere = { origin: 'https://example.com' };
  const person = { name: 'Spam', color: 'teal' };
  for (const [method, url, payload] of [
    ['POST', '/api/people', person],
    ['PUT', '/api/people/1', person],
    ['DELETE', '/api/people/1', undefined],
  ] as const) {
    expect((await ask(method, url, payload, elsewhere)).status).toBe(403);
  }
  expect(await manage()).toEqual(before);
});
