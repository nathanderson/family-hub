import { readFileSync } from 'node:fs';
import type { Settings } from '../shared/api.ts';

export interface Config extends Settings {
  latitude: number;
  longitude: number;
  port: number;
}

/** A problem the household can fix, with a message written for them. */
export class ConfigError extends Error {}

const KNOWN = [
  'locationName',
  'latitude',
  'longitude',
  'timeZone',
  'temperatureUnit',
  'clockFormat',
  'port',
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
  };

  // Catches misspelled optional settings, which would otherwise be ignored silently.
  for (const name of Object.keys(raw)) {
    if (!KNOWN.includes(name)) problems.push(`"${name}" is not a setting.`);
  }
  if (problems.length > 0) {
    throw new ConfigError(`The configuration has problems:\n  ${problems.join('\n  ')}`);
  }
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
    throw new ConfigError(`${path} is not valid JSON: ${(error as Error).message}`);
  }
  return parseConfig(json);
}
