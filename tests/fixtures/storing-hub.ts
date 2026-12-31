/** A hub that stores data in the file it is given, for a test to stop without warning. */
import { buildApp } from '../../src/server/app.ts';
import { stillFeeds } from '../../src/server/still-feeds.ts';
import { openStore } from '../../src/server/store.ts';
import { sampleState } from '../../src/web/test-data.ts';

const app = buildApp({
  settings: sampleState().settings,
  weather: { latest: null },
  feeds: stillFeeds(),
  store: openStore(process.argv[2]!),
  manageUrl: '',
});
console.log(await app.listen({ port: 0, host: '127.0.0.1' }));
