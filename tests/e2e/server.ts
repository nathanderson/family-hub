/** The real hub serving the real build, with sample weather in place of Open-Meteo. */
import { resolve } from 'node:path';
import { buildApp } from '../../src/server/app.ts';
import { readWebBuild } from '../../src/server/web-build.ts';
import { sampleState } from '../../src/web/test-data.ts';

const { settings, weather } = sampleState();
const app = buildApp({ settings, weather: { latest: weather }, web: readWebBuild(resolve('dist')) });
await app.listen({ port: Number(process.argv[2]), host: '127.0.0.1' });
