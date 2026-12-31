import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { loadConfig, parseCalendars, parseConfig } from './config.ts';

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
    calendars: [],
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

const secret = 'https://calendar.example/private-abc123/basic.ics';

test('reads several calendars, and subscription addresses as secure ones', () => {
  const calendars = [
    { name: 'Family', url: secret },
    { name: ' Soccer ', url: 'webcal://team.example/games.ics' },
    { name: 'Club', url: 'http://club.example/all.ics' },
  ];
  expect(parseCalendars(calendars)).toEqual([
    calendars[0],
    { name: 'Soccer', url: 'https://team.example/games.ics' },
    calendars[2],
  ]);
});

test.each([
  [{ name: undefined }, 'Calendar 2: "name"'],
  [{ url: 'private-abc123' }, 'Calendar 2 ("Soccer"): "url"'],
  [{ url: 'file:///private-abc123' }, 'Calendar 2 ("Soccer"): "url"'],
  [{ colour: 'teal' }, 'Calendar 2 ("Soccer"): only'],
  [{ name: 'FAMILY' }, 'Calendar 2 ("FAMILY"): calendar 1 has the same name'],
])('explains a calendar with %j, without its address', (change, message) => {
  const good = { name: 'Soccer', url: secret };
  const calendars = [{ ...good, name: 'Family' }, { ...good, ...change }];
  const read = () => parseCalendars(calendars);
  expect(read).toThrow(message);
  expect(read).not.toThrow('abc123');
});

test.each(['teal', 'red', 7, null])('ignores the color %j that earlier versions asked for', (color) => {
  const calendars = [{ name: 'Family', color, url: secret }];
  expect(parseCalendars(calendars)).toEqual([{ name: 'Family', url: secret }]);
});

test('rejects calendars that are not a list', () => {
  expect(() => parseCalendars({})).toThrow('"calendars" must be a list');
});

test.each([[[{ name: 7 }]], [{}], ['none']])('leaves calendars as they are, even %j', (calendars) => {
  // Once they have been copied, a mistake in them must not stop the hub.
  expect(parseConfig({ ...required, calendars }).calendars).toEqual(calendars);
});

test.each([`{"calendars":[{"url":"${secret}" "name"`, `{"url": ${secret}}`, `"${secret}`])(
  'never quotes a broken file, which could hold addresses: %#',
  (text) => {
    const path = join(mkdtempSync(join(tmpdir(), 'hub-')), 'config.json');
    writeFileSync(path, text);
    const read = () => loadConfig(path, 'example');
    expect(read).toThrow('not valid JSON');
    expect(read).not.toThrow(/abc123|calendar\.example|https/);
  },
);
