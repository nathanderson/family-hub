import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import type { Weather } from '../shared/api.ts';
import { buildApp, type AppOptions } from './app.ts';
import { fetchOccurrences } from './calendar-feed.ts';
import type { Config } from './config.ts';
import { RefreshingCache } from './refreshing-cache.ts';
import { openStore } from './store.ts';
import { readWebBuild } from './web-build.ts';

const config: Config = {
  locationName: 'Home',
  latitude: 40.7128,
  longitude: -74.006,
  timeZone: 'America/New_York',
  temperatureUnit: 'fahrenheit',
  clockFormat: '12h',
  port: 8080,
  calendars: [],
};
const weather: Weather = {
  fetchedAt: '2026-12-25T15:00:00.000Z',
  current: {
    temperature: 47.6,
    condition: 'partly',
    isDay: true,
    feelsLike: 42.3,
    humidity: 61,
    wind: 8.7,
  },
  days: [],
  hours: [],
};

const manageUrl = 'http://family-hub.local:8080/manage';
const build = (options: Partial<AppOptions>) =>
  buildApp({
    settings: config,
    weather: { latest: null },
    calendars: [],
    store: openStore(':memory:'),
    manageUrl,
    ...options,
  });

function webBuild(asset = 'index-abc.js', manageAsset = 'manage-abc.js') {
  const directory = mkdtempSync(join(tmpdir(), 'hub-web-'));
  mkdirSync(join(directory, 'assets'));
  writeFileSync(join(directory, 'assets', asset), 'console.log(1)');
  writeFileSync(
    join(directory, 'index.html'),
    `<meta name="hub-version" content="__HUB_VERSION__"><script src="/assets/${asset}"></script>`,
  );
  mkdirSync(join(directory, 'manage/assets'), { recursive: true });
  writeFileSync(join(directory, 'manage/assets', manageAsset), 'console.log(2)');
  writeFileSync(
    join(directory, 'manage/manage.html'),
    `<script src="/manage/assets/${manageAsset}"></script>`,
  );
  return readWebBuild(directory);
}

test('sends settings and weather, and never the coordinates', async () => {
  const app = build({ weather: { latest: weather } });
  const state = await app.inject('/api/state');
  expect(state.json()).toEqual({
    version: 'development',
    settings: {
      locationName: 'Home',
      timeZone: 'America/New_York',
      temperatureUnit: 'fahrenheit',
      clockFormat: '12h',
    },
    weather,
    calendars: [],
    events: [],
    people: [],
    meals: [],
    dinners: [],
    tasks: { date: expect.any(String), exist: false, listed: [] },
    manageUrl,
  });
  expect(state.headers['cache-control']).toBe('no-store');
  const health = await app.inject('/api/health');
  for (const body of [state.body, health.body]) {
    expect(body).not.toMatch(/latitude|longitude|40\.7|74\.0/);
  }
});

test('reports health with and without weather', async () => {
  const source: { latest: Weather | null } = { latest: null };
  const app = build({ weather: source });
  expect((await app.inject('/api/state')).json().weather).toBeNull();
  expect((await app.inject('/api/health')).json()).toEqual({
    status: 'ok',
    version: 'development',
    deployed: null,
    weather: { lastRetrievedAt: null },
    calendars: [],
  });
  source.latest = weather;
  expect((await app.inject('/api/health')).json().weather.lastRetrievedAt).toBe(weather.fetchedAt);
});

test('reports what was deployed', async () => {
  const deployed = 'add-tasks 3a4100b';
  expect((await build({ deployed }).inject('/api/health')).json().deployed).toBe(deployed);
});

test('serves the display with the right caching and its own version', async () => {
  const web = webBuild();
  const app = build({ web });
  const page = await app.inject('/');
  expect(page.headers['content-type']).toContain('text/html');
  expect(page.headers['cache-control']).toBe('no-cache');
  expect(page.body).toContain(`content="${web.version}"`);
  expect((await app.inject('/api/state')).json().version).toBe(web.version);

  const asset = await app.inject('/assets/index-abc.js');
  expect(asset.statusCode).toBe(200);
  expect(asset.headers['cache-control']).toBe('public, max-age=31536000, immutable');
  expect((await app.inject('/config.json')).statusCode).toBe(404);
  expect((await app.inject('/assets/../index.html')).statusCode).toBe(404);
});

test('serves the phone page beside the display', async () => {
  const app = build({ web: webBuild() });
  const page = await app.inject('/manage');
  expect(page.headers['content-type']).toContain('text/html');
  expect(page.headers['cache-control']).toBe('no-cache');
  expect(page.body).toContain('/manage/assets/manage-abc.js');
  expect((await app.inject('/manage/assets/manage-abc.js')).statusCode).toBe(200);
});

test('changes version only when the display changes', () => {
  expect(webBuild().version).toBe(webBuild().version);
  expect(webBuild('index-def.js').version).not.toBe(webBuild().version);
  expect(webBuild('index-abc.js', 'manage-def.js').version).toBe(webBuild().version);
});

test('says how to fix a missing build', () => {
  expect(() => readWebBuild('/nowhere')).toThrow('npm run build');
});

test('sends working, failing and never-retrieved calendars, and never their addresses', async () => {
  const day = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  const event = `BEGIN:VEVENT\nUID:mum@example.com\nSUMMARY:Trip\nDTSTART;VALUE=DATE:${day}\nRRULE:FREQ=DAILY;COUNT=3\nDESCRIPTION:Door code 4321\nATTENDEE:mailto:dad@example.com\nEND:VEVENT`;
  const feed = `BEGIN:VCALENDAR\n${event}\nEND:VCALENDAR`;
  const log: string[] = [];
  let online = true;
  const answers: Record<string, () => Promise<Response>> = {
    family: async () => new Response(feed),
    sports: async () => {
      if (online) return new Response(feed);
      throw new TypeError('fetch failed: https://feeds.example/secret-sports', {
        cause: Object.assign(new Error('feeds.example'), { code: 'ENOTFOUND' }),
      });
    },
    work: async () => new Response('secret-work', { status: 404 }),
    school: async () => new Response('<html>Sign in to secret-school</html>'),
  };
  const calendars = Object.keys(answers).map((name) => ({
    name,
    feed: new RefreshingCache(
      async () => {
        const url = `https://feeds.example/secret-${name}`;
        return (await fetchOccurrences(url, 'America/New_York', answers[name] as typeof fetch))
          .occurrences;
      },
      (error) => log.push(`${name}: ${(error as Error).message}`),
    ),
  }));
  const start = () => Promise.all(calendars.map(({ feed }) => feed.start()));
  await start();
  online = false;
  await start();
  for (const { feed } of calendars) feed.stop();

  const app = build({ calendars });
  const response = await app.inject('/api/state');
  const state = response.json();
  expect(state.calendars).toEqual([
    { name: 'family', lastUpdated: expect.any(String) },
    { name: 'sports', lastUpdated: expect.any(String) },
    { name: 'work', lastUpdated: null },
    { name: 'school', lastUpdated: null },
  ]);
  // The invitation is on two calendars, and belongs to the first.
  expect(state.events.length).toBeGreaterThan(0);
  for (const event of state.events) {
    expect(event.calendar).toBe(0);
    expect(Object.keys(event).sort()).toEqual(
      ['allDay', 'calendar', 'end', 'id', 'people', 'place', 'start', 'title'],
    );
  }
  expect(log).toEqual([
    'work: the address answered 404',
    'school: the address did not return a calendar',
    'sports: the request failed (ENOTFOUND)',
    'work: the address answered 404',
    'school: the address did not return a calendar',
  ]);
  const health = (await app.inject('/api/health')).body;
  expect(response.body + health + log.join()).not.toMatch(/secret|feeds\.example|4321|@example/);
});

test('says whose events are, with people and links added after the calendars were read', async () => {
  const event = (title: string, key = title) => ({
    key,
    title,
    place: null,
    allDay: true,
    start: '2026-12-25',
    end: '2026-12-26',
  });
  const feed = (...latest: ReturnType<typeof event>[]) => ({
    latest,
    lastSuccess: new Date(),
  });
  const store = openStore(':memory:');
  const app = build({
    store,
    calendars: [
      {
        name: 'Family',
        feed: feed(event('Reese & Colby dentist'), event('Movie night')),
      },
      { name: 'Work', feed: feed(event('Reese dentist')) },
      { name: 'Travel', feed: feed(event('Reese dentist'), event('Flight')) },
    ],
  });
  const state = async () => (await app.inject('/api/state')).json();
  const whose = async () =>
    Object.fromEntries((await state()).events.map((e: { title: string; people: number[] }) => [e.title, e.people]));
  expect(new Set(Object.values(await whose()).flat())).toEqual(new Set());

  store.addPerson({ name: 'Colby', color: 'green' });
  store.addPerson({ name: 'Reese', color: 'lime' });
  store.addPerson({ name: 'Nathan', color: 'teal' });
  expect((await state()).people).toEqual(store.people());
  expect(await whose()).toEqual({
    'Reese & Colby dentist': [1, 2],
    'Movie night': [],
    'Reese dentist': [2],
    Flight: [],
  });
  // On two calendars, and only the second is linked.
  store.linkCalendar('Travel', 3);
  expect(await whose()).toMatchObject({ 'Reese dentist': [3], Flight: [3] });
  store.removePerson(3, '2026-12-28');
  expect(await whose()).toMatchObject({ 'Reese dentist': [2], Flight: [] });
});
