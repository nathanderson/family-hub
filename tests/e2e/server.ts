/** The real hub serving the real build, with sample weather in place of Open-Meteo. */
import { resolve } from 'node:path';
import { buildApp } from '../../src/server/app.ts';
import { readWebBuild } from '../../src/server/web-build.ts';
import { sampleState } from '../../src/web/test-data.ts';

const { settings, weather, calendars, events } = sampleState();
const app = buildApp({
  settings,
  weather: { latest: weather },
  calendars: calendars.map(({ name, color, lastUpdated }, i) => ({
    name,
    color,
    feed: {
      lastSuccess: new Date(lastUpdated!),
      latest: events
        .filter(({ calendar }) => calendar === i)
        .map(({ id, calendar: _, ...event }) => ({ key: id, ...event })),
    },
  })),
  web: readWebBuild(resolve('dist')),
});
await app.listen({ port: Number(process.argv[2]), host: '127.0.0.1' });
