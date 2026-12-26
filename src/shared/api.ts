/** Types shared by the hub server and the display. */

export type TemperatureUnit = 'fahrenheit' | 'celsius';
export type ClockFormat = '12h' | '24h';

export type Condition =
  | 'clear'
  | 'partly'
  | 'cloudy'
  | 'fog'
  | 'rain'
  | 'sleet'
  | 'snow'
  | 'storm'
  | 'unknown';

export interface Settings {
  locationName: string;
  timeZone: string;
  temperatureUnit: TemperatureUnit;
  clockFormat: ClockFormat;
}

export interface DayForecast {
  /** Calendar date at the location, as YYYY-MM-DD. */
  date: string;
  condition: Condition;
  high: number;
  low: number;
  /** Percentage, or null when the source has none. */
  precipitationChance: number | null;
}

export interface Weather {
  /** When the hub retrieved this, as an ISO 8601 time. */
  fetchedAt: string;
  current: { temperature: number; condition: Condition; isDay: boolean };
  days: DayForecast[];
}

export interface HubState {
  version: string;
  settings: Settings;
  weather: Weather | null;
}

export interface Health {
  status: 'ok';
  version: string;
  weather: { lastRetrievedAt: string | null };
}
