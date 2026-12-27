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

/** Names of colors in the design system. */
export const CALENDAR_COLORS = ['coral', 'lime', 'green', 'teal', 'violet', 'pink'] as const;
export type CalendarColor = (typeof CALENDAR_COLORS)[number];

export interface Calendar {
  name: string;
  color: CalendarColor;
  /** When the hub last retrieved this, as an ISO 8601 time, or null if it has not yet. */
  lastUpdated: string | null;
}

/** The days, starting with the day of the last update, that a calendar's events cover. */
export const CALENDAR_DAYS = 8;

/** One occurrence of an event. */
export interface CalendarEvent {
  id: string;
  /** Position in the list of calendars. */
  calendar: number;
  title: string;
  place: string | null;
  allDay: boolean;
  /**
   * ISO 8601 times, or for all-day events YYYY-MM-DD dates. The end is not part of the event, so
   * an all-day event ends on the day after its last.
   */
  start: string;
  end: string;
}

export interface Meal {
  id: number;
  name: string;
}

/** The meal planned for a day. It may no longer be one of the meals to choose from. */
export interface Dinner {
  /** Calendar date in the household's time zone, as YYYY-MM-DD. */
  date: string;
  meal: Meal;
}

export interface HubState {
  version: string;
  settings: Settings;
  weather: Weather | null;
  calendars: Calendar[];
  events: CalendarEvent[];
  /** The meals to choose from, in alphabetical order. */
  meals: Meal[];
  /** Those planned for the same days that events cover. */
  dinners: Dinner[];
  /** Where phones on the home network can manage the meals. */
  manageUrl: string;
}

/** What the phone page manages. */
export interface ManageState {
  meals: Meal[];
}

/** Why the hub did not do as asked, in words for the person who asked. */
export interface Refusal {
  message: string;
  /** The entry to correct, if that is the reason. */
  field?: 'name';
}

export interface Health {
  status: 'ok';
  version: string;
  /** The commit the hub was started from, or null if it is not in a Git repository. */
  commit: string | null;
  weather: { lastRetrievedAt: string | null };
  calendars: { name: string; lastRetrievedAt: string | null }[];
}
