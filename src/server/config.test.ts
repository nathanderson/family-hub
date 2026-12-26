import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { loadConfig, parseConfig } from './config.ts';

const required = {
  locationName: 'Home',
  latitude: 40.7,
  longitude: -74,
  timeZone: 'America/New_York',
};

test('fills in the optional settings', () => {
  expect(parseConfig(required)).toEqual({
    ...required,
    temperatureUnit: 'fahrenheit',
    clockFormat: '12h',
    port: 8080,
  });
});

test('accepts the committed example', () => {
  expect(parseConfig(JSON.parse(readFileSync('config.example.json', 'utf8'))).port).toBe(8080);
});

test.each([
  ['locationName', ' '],
  ['locationName', undefined],
  ['latitude', 91],
  ['latitude', undefined],
  ['longitude', '-74'],
  ['timeZone', 'America/Gotham'],
  ['timeZone', '+05:00'],
  ['timeZone', undefined],
  ['temperatureUnit', 'kelvin'],
  ['clockFormat', 24],
  ['port', 80.5],
  ['port', 0],
  ['clockformat', '24h'],
])('names %s when it is %j', (name, value) => {
  expect(() => parseConfig({ ...required, [name]: value })).toThrow(`"${name}"`);
});

test('reports every problem at once', () => {
  expect(() => parseConfig({ ...required, port: 0, latitude: 100 })).toThrow(
    /"latitude"[^]*"port"/,
  );
});

test('explains a missing file', () => {
  expect(() => loadConfig('/nowhere/config.json', '/app/config.example.json')).toThrow(
    /\/nowhere\/config\.json[^]*\/app\/config\.example\.json/,
  );
});

test('explains a file that is not JSON', () => {
  const path = join(mkdtempSync(join(tmpdir(), 'hub-')), 'config.json');
  writeFileSync(path, '{ "port": ');
  expect(() => loadConfig(path, 'example')).toThrow('not valid JSON');
});
