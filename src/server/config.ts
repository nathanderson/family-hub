import { readFileSync } from 'node:fs';
import type { Settings } from '../shared/api.ts';
import { nameKey } from '../shared/names.ts';

export interface CalendarConfig {
  name: string;
  /** Often a secret: whoever has it can read the calendar. Never log it or send it to displays. */
  url: string;
}

export interface Config extends Settings {
  latitude: number;
  longitude: number;
  port: number;
  /** As it is in the file, because it only matters until the calendars have been copied. */
  calendars: unknown;
}

/** A problem the household can fix, with a message written for them. */
export class ConfigError extends Error {}

const problemsError = (problems: string[]) =>
  new ConfigError(`The configuration has problems:\n  ${problems.join('\n  ')}`);

const KNOWN = [
  'locationName',
  'latitude',
  'longitude',
  'timeZone',
  'temperatureUnit',
  'clockFormat',
  'port',
  'calendars',
];

function isTimeZone(value: string): boolean {
  // Intl also accepts offsets such as "+05:00", which the weather source does not.
  if (!/^[A-Za-z]/.test(value)) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

const LONGEST_ADDRESS = 2_000;

/** Returns null for anything that is not a web address. */
export function feedAddress(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > LONGEST_ADDRESS) return null;
  const url = URL.parse(value.trim().replace(/^webcals?:/i, 'https:'));
  return url && /^https?:$/.test(url.protocol) ? url.href : null;
}

/** Reads the calendars to copy. Messages name the calendar and never quote its address. */
export function parseCalendars(input: unknown): CalendarConfig[] {
  if (!Array.isArray(input)) throw problemsError(['"calendars" must be a list.']);
  const problems: string[] = [];
  const calendars = input.map((item: unknown, i): CalendarConfig => {
    const raw = (typeof item === 'object' && item !== null ? item : {}) as Record<string, unknown>;
    const name = typeof raw.name === 'string' ? raw.name.trim() : '';
    const which = `Calendar ${i + 1}${name && ` ("${name}")`}`;
    if (!name) problems.push(`${which}: "name" must be a name to show on the display.`);
    const url = feedAddress(raw.url);
    if (!url) problems.push(`${which}: "url" must be a web address.`);
    // Earlier versions required a color. It no longer means anything, and does no harm.
    if (Object.keys(raw).some((key) => !['name', 'color', 'url'].includes(key))) {
      problems.push(`${which}: only "name" and "url" can be set.`);
    }
    return { name, url: url ?? '' };
  });
  for (const [i, { name }] of calendars.entries()) {
    const first = calendars.findIndex((other) => nameKey(other.name) === nameKey(name));
    if (name && first < i) {
      problems.push(
        `Calendar ${i + 1} ("${name}"): calendar ${first + 1} has the same name. Each needs its own.`,
      );
    }
  }
  if (problems.length > 0) throw problemsError(problems);
  return calendars;
}

/** JavaScript's own message can quote the file, which holds secret addresses. */
function jsonProblem(error: unknown): string {
  const position = /line \d+ column \d+/.exec((error as Error).message);
  return position
    ? `look near ${position[0]}`
    : 'check for a missing or extra comma, bracket or quotation mark';
}

export function parseConfig(input: unknown): Config {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new ConfigError('The configuration must be a JSON object.');
  }
  const raw = input as Record<string, unknown>;
  const problems: string[] = [];

  function read<T>(name: string, fallback: T, valid: (value: unknown) => boolean, rule: string): T {
    const value = raw[name] ?? fallback;
    if (!valid(value)) problems.push(`"${name}" ${rule}.`);
    return value as T;
  }
  const between = (min: number, max: number) => (value: unknown) =>
    typeof value === 'number' && value >= min && value <= max;

  const config: Config = {
    locationName: read(
      'locationName',
      '',
      (v) => typeof v === 'string' && v.trim() !== '',
      'must be a name to show on the display',
    ),
    latitude: read('latitude', NaN, between(-90, 90), 'must be a number from -90 to 90'),
    longitude: read('longitude', NaN, between(-180, 180), 'must be a number from -180 to 180'),
    timeZone: read(
      'timeZone',
      '',
      (v) => typeof v === 'string' && isTimeZone(v),
      'must be a time zone name such as "America/New_York"',
    ),
    temperatureUnit: read(
      'temperatureUnit',
      'fahrenheit',
      (v) => v === 'fahrenheit' || v === 'celsius',
      'must be "fahrenheit" or "celsius"',
    ),
    clockFormat: read(
      'clockFormat',
      '12h',
      (v) => v === '12h' || v === '24h',
      'must be "12h" or "24h"',
    ),
    port: read(
      'port',
      8080,
      (v) => Number.isInteger(v) && between(1, 65535)(v),
      'must be a whole number from 1 to 65535',
    ),
    calendars: raw.calendars ?? [],
  };

  // Catches misspelled optional settings, which would otherwise be ignored silently.
  for (const name of Object.keys(raw)) {
    if (!KNOWN.includes(name)) problems.push(`"${name}" is not a setting.`);
  }
  if (problems.length > 0) throw problemsError(problems);
  return config;
}

export function loadConfig(path: string, examplePath: string): Config {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    throw new ConfigError(
      `There is no configuration file at ${path}.\nCopy ${examplePath} to that path and edit it.`,
    );
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (error) {
    throw new ConfigError(`${path} is not valid JSON: ${jsonProblem(error)}.`);
  }
  return parseConfig(json);
}
