import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import type { Weather } from '../shared/api.ts';
import { buildApp } from './app.ts';
import type { Config } from './config.ts';
import { readWebBuild } from './web-build.ts';

const config: Config = {
  locationName: 'Home',
  latitude: 40.7128,
  longitude: -74.006,
  timeZone: 'America/New_York',
  temperatureUnit: 'fahrenheit',
  clockFormat: '12h',
  port: 8080,
};
const weather: Weather = {
  fetchedAt: '2026-12-25T15:00:00.000Z',
  current: { temperature: 47.6, condition: 'partly', isDay: true },
  days: [],
};

function webBuild(asset = 'index-abc.js') {
  const directory = mkdtempSync(join(tmpdir(), 'hub-web-'));
  mkdirSync(join(directory, 'assets'));
  writeFileSync(join(directory, 'assets', asset), 'console.log(1)');
  writeFileSync(
    join(directory, 'index.html'),
    `<meta name="hub-version" content="__HUB_VERSION__"><script src="/assets/${asset}"></script>`,
  );
  return readWebBuild(directory);
}

test('sends settings and weather, and never the coordinates', async () => {
  const app = buildApp({ settings: config, weather: { latest: weather } });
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
  });
  expect(state.headers['cache-control']).toBe('no-store');
  const health = await app.inject('/api/health');
  for (const body of [state.body, health.body]) {
    expect(body).not.toMatch(/latitude|longitude|40\.7|74\.0/);
  }
});

test('reports health with and without weather', async () => {
  const source: { latest: Weather | null } = { latest: null };
  const app = buildApp({ settings: config, weather: source });
  expect((await app.inject('/api/state')).json().weather).toBeNull();
  expect((await app.inject('/api/health')).json()).toEqual({
    status: 'ok',
    version: 'development',
    weather: { lastRetrievedAt: null },
  });
  source.latest = weather;
  expect((await app.inject('/api/health')).json().weather.lastRetrievedAt).toBe(weather.fetchedAt);
});

test('serves the display with the right caching and its own version', async () => {
  const web = webBuild();
  const app = buildApp({ settings: config, weather: { latest: null }, web });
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

test('changes version only when the build changes', () => {
  expect(webBuild().version).toBe(webBuild().version);
  expect(webBuild('index-def.js').version).not.toBe(webBuild().version);
});

test('says how to fix a missing build', () => {
  expect(() => readWebBuild('/nowhere')).toThrow('npm run build');
});
