/**
 * Shows the family's real calendars as they would look on another day, in a hub of its own that
 * leaves the usual one alone:
 *
 *   npm run preview -- 2026-08-30
 *
 * The preview believes it is 8:00 AM that day. Past forecasts are not available, so it shows
 * today's under the other dates.
 */
import { join } from 'node:path';
import { runInThisContext } from 'node:vm';
import { build } from 'vite';
import { buildApp } from '../src/server/app.ts';
import { CalendarFeeds } from '../src/server/calendar-feeds.ts';
import { ConfigError, loadConfig, type Config } from '../src/server/config.ts';
import { fetchWeather } from '../src/server/open-meteo.ts';
import { RefreshingCache } from '../src/server/refreshing-cache.ts';
import { openStore, readCalendars, StoreError } from '../src/server/store.ts';
import { readWebBuild } from '../src/server/web-build.ts';
import { instantOf } from '../src/server/zoned-time.ts';

const PORT = 5174;
const DAY = 24 * 60 * 60_000;
const root = join(import.meta.dirname, '..');

const date = process.argv[2] ?? '';
if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
  console.error('Give the day to show, such as: npm run preview -- 2026-08-30');
  process.exit(1);
}

function readConfig(): Config {
  try {
    const path = process.env.HUB_CONFIG ?? join(root, 'config.json');
    return loadConfig(path, join(root, 'config.example.json'));
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    console.error(error.message);
    process.exit(1);
  }
}
const config = readConfig();

function readStoredCalendars() {
  try {
    return readCalendars(join(root, 'data/hub.db'));
  } catch (error) {
    if (!(error instanceof StoreError)) throw error;
    console.error(error.message);
    process.exit(1);
  }
}
// Without the people they are linked to, who are not in the preview.
const calendars = readStoredCalendars().map((calendar) => ({ ...calendar, personId: null }));

// Built apart from dist/, which the usual hub may be serving.
const outDir = join(root, 'build/preview');
for (const [file, folder] of [['vite.config.ts', ''], ['vite.manage.config.ts', 'manage']] as const) {
  await build({
    configFile: join(root, file),
    logLevel: 'warn',
    build: { outDir: join(outDir, folder) },
  });
}
const web = readWebBuild(outDir);

const start = instantOf(Date.parse(`${date}T08:00Z`), config.timeZone);

// The hub and the display each ask their own clock what day it is, so both are moved.
const moveClock = `{
  const RealDate = Date;
  const offset = ${start - Date.now()};
  globalThis.Date = class extends RealDate {
    constructor(...args) {
      if (args.length > 0) super(...args);
      else super(RealDate.now() + offset);
    }
    static now() {
      return RealDate.now() + offset;
    }
  };
}`;
runInThisContext(moveClock);

const problem = (name: string) => (error: unknown) =>
  console.error(`${name} could not be retrieved: ${(error as Error).message}`);
const weather = new RefreshingCache(async () => {
  const latest = await fetchWeather(config);
  const dateOf = (i: number) => new Date(Date.parse(date) + i * DAY).toISOString().slice(0, 10);
  return { ...latest, days: latest.days.map((day, i) => ({ ...day, date: dateOf(i) })) };
}, problem('Weather'));
// Has only the calendars, and is gone when the preview stops, so that nothing done here changes
// the real plan.
const store = openStore(':memory:');
const feeds = new CalendarFeeds({
  timeZone: config.timeZone,
  nameOf: (id) => store.calendars().find((calendar) => calendar.id === id)?.name,
  warn: console.error,
});

const app = buildApp({
  settings: config,
  weather,
  feeds,
  store,
  manageUrl: `http://localhost:${PORT}/manage`,
  web: { ...web, indexHtml: web.indexHtml.replace('<head>', `<head><script>${moveClock}</script>`) },
});
await app.listen({ port: PORT, host: '127.0.0.1' });
const added = calendars.map((calendar) => ({ ...calendar, id: store.addCalendar(calendar) }));
await Promise.all([
  weather.start(),
  ...added.map(async ({ id, ...calendar }) => {
    const first = await feeds.retrieve(calendar.url).catch((error: Error) => {
      problem(`Calendar "${calendar.name}"`)(error);
      return undefined;
    });
    feeds.start(id, calendar.url, first);
  }),
]);
for (const { id, name } of store.calendars()) {
  const events = feeds.get(id)?.latest?.occurrences.length;
  console.log(`${name}: ${events ?? 'no'} events in the 8 days from ${date}`);
}
console.log(`Open http://localhost:${PORT} to see ${date}. Press Ctrl+C to stop.`);
