import { join } from 'node:path';
import { DEV_PORT } from '../shared/dev-port.ts';
import { buildApp } from './app.ts';
import { fetchOccurrences } from './calendar-feed.ts';
import { ConfigError, loadConfig, type Config } from './config.ts';
import { fetchWeather } from './open-meteo.ts';
import { localName } from './local-name.ts';
import { RefreshingCache } from './refreshing-cache.ts';
import { runningCommit } from './running-commit.ts';
import { openStore, StoreError, type Store } from './store.ts';
import { readWebBuild } from './web-build.ts';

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

function readStore(): Store {
  // Trying things out in development must not change what the family has planned.
  const path = join(root, 'data', dev ? 'dev.db' : 'hub.db');
  try {
    return openStore(path);
  } catch (error) {
    if (!(error instanceof StoreError)) throw error;
    console.error(error.message);
    process.exit(1);
  }
}

const config = readConfig();
const store = readStore();
const weather = new RefreshingCache(
  () => fetchWeather(config),
  (error) => app.log.warn(`Weather could not be retrieved: ${error}`),
);
const calendars = config.calendars.map(({ name, color, url }) => {
  let reported = 0;
  const feed = new RefreshingCache(
    async () => {
      const { occurrences, unreadable } = await fetchOccurrences(url, config.timeZone);
      if (unreadable !== reported) {
        app.log.warn(`Calendar "${name}" has ${unreadable} events that could not be read`);
      }
      reported = unreadable;
      return occurrences;
    },
    (error) =>
      app.log.warn(`Calendar "${name}" could not be retrieved: ${(error as Error).message}`),
  );
  return { name, color, feed };
});
const caches = [weather, ...calendars.map(({ feed }) => feed)];
const app = buildApp({
  settings: config,
  weather,
  calendars,
  store,
  manageUrl: dev ? 'http://localhost:5173/manage' : `http://${localName()}:${config.port}/manage`,
  commit: runningCommit(root),
  ...(dev ? {} : { web: readWebBuild(join(root, 'dist')) }),
  logger: true,
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    for (const cache of caches) cache.stop();
    void app.close().then(() => {
      store.close();
      process.exit(0);
    });
  });
}

await app.listen(dev ? { port: DEV_PORT, host: '127.0.0.1' } : { port: config.port, host: '0.0.0.0' });
for (const cache of caches) void cache.start();
