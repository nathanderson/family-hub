import { resolve } from 'node:path';
import { buildApp } from '../../src/server/app.ts';
import { CalendarFeeds, type Feed, type Feeds } from '../../src/server/calendar-feeds.ts';
import { openStore } from '../../src/server/store.ts';
import { readWebBuild } from '../../src/server/web-build.ts';
import { sampleState } from '../../src/web/test-data.ts';

/**
 * The real hub serving the real build, with sample data in place of the internet's, and no meals.
 * Calendars that a test adds are really retrieved, so it has to serve them itself.
 */
export async function startHub(port: number) {
  const { settings, weather, calendars, events } = sampleState();
  const store = openStore(':memory:');
  const live = new CalendarFeeds({ timeZone: settings.timeZone, nameOf: () => '', warn: () => {} });
  const samples = new Map<number, Feed>();
  for (const [i, { name, lastUpdated }] of calendars.entries()) {
    const url = `https://${name.toLowerCase()}.example/secret.ics`;
    samples.set(store.addCalendar({ name, url, personId: null }), {
      lastSuccess: new Date(lastUpdated!),
      latest: {
        name: `${name} feed`,
        unreadable: 0,
        occurrences: events
          .filter(({ calendar }) => calendar === i)
          .map(({ id, calendar: _, people: __, ...event }) => ({ key: id, ...event })),
      },
    });
  }
  const feeds: Feeds = {
    get: (id) => samples.get(id) ?? live.get(id),
    retrieve: (url) => live.retrieve(url),
    start(id, url, first) {
      samples.delete(id);
      live.start(id, url, first);
    },
    stop(id) {
      samples.delete(id);
      live.stop(id);
    },
  };
  const app = buildApp({
    settings,
    weather: { latest: weather },
    feeds,
    store,
    manageUrl: `http://family-hub.local:${port}/manage`,
    web: readWebBuild(resolve('dist')),
  });
  const address = await app.listen({ port, host: '127.0.0.1' });
  const close = async () => {
    live.stopAll();
    await app.close();
  };
  return { address, close };
}
