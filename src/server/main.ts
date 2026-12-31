import { join } from 'node:path';
import { DEV_PORT } from '../shared/dev-port.ts';
import { buildApp } from './app.ts';
import { CalendarFeeds } from './calendar-feeds.ts';
import { ConfigError, loadConfig, parseCalendars, type Config } from './config.ts';
import { deployed } from './deployed.ts';
import { fetchWeather } from './open-meteo.ts';
import { localName } from './local-name.ts';
import { RefreshingCache } from './refreshing-cache.ts';
import { openStore, StoreError, type Store } from './store.ts';
import { readWebBuild } from './web-build.ts';
import { wallTime } from './zoned-time.ts';

const root = join(import.meta.dirname, '../..');
const dev = process.argv.includes('--dev');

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

function readStore({ calendars, timeZone }: Config): Store {
  // Trying things out in development must not change what the family has planned.
  const path = join(root, 'data', dev ? 'dev.db' : 'hub.db');
  try {
    const store = openStore(path);
    const today = new Date(wallTime(Date.now(), timeZone)).toISOString().slice(0, 10);
    store.importCalendars(() => parseCalendars(calendars), today);
    return store;
  } catch (error) {
    if (!(error instanceof StoreError || error instanceof ConfigError)) throw error;
    console.error(error.message);
    process.exit(1);
  }
}

const config = readConfig();
const store = readStore(config);
const weather = new RefreshingCache(
  () => fetchWeather(config),
  (error) => app.log.warn(`Weather could not be retrieved: ${error}`),
);
const feeds = new CalendarFeeds({
  timeZone: config.timeZone,
  nameOf: (id) => store.calendars().find((calendar) => calendar.id === id)?.name,
  warn: (message) => app.log.warn(message),
});
const app = buildApp({
  settings: config,
  weather,
  feeds,
  store,
  manageUrl: dev ? 'http://localhost:5173/manage' : `http://${localName()}:${config.port}/manage`,
  deployed: deployed(root),
  ...(dev ? {} : { web: readWebBuild(join(root, 'dist')) }),
  logger: true,
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    weather.stop();
    feeds.stopAll();
    void app.close().then(() => {
      store.close();
      process.exit(0);
    });
  });
}

await app.listen(dev ? { port: DEV_PORT, host: '127.0.0.1' } : { port: config.port, host: '0.0.0.0' });
void weather.start();
for (const { id, url } of store.calendars()) feeds.start(id, url);
if (!Array.isArray(config.calendars) || config.calendars.length > 0) {
  app.log.info(
    'The hub no longer uses "calendars" in the configuration. Manage them on the phone page.',
  );
}
