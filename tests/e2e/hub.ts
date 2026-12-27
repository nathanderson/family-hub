import { resolve } from 'node:path';
import { buildApp } from '../../src/server/app.ts';
import { openStore } from '../../src/server/store.ts';
import { readWebBuild } from '../../src/server/web-build.ts';
import { sampleState } from '../../src/web/test-data.ts';

/** The real hub serving the real build, with sample data in place of the internet's, and no meals. */
export async function startHub(port: number) {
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
    store: openStore(':memory:'),
    manageUrl: `http://family-hub.local:${port}/manage`,
    web: readWebBuild(resolve('dist')),
  });
  const address = await app.listen({ port, host: '127.0.0.1' });
  return { address, close: () => app.close() };
}
