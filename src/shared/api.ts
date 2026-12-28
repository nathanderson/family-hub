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

/** Names of colors in the design system. No two people have the same one. */
export const PERSON_COLORS = ['coral', 'lime', 'green', 'teal', 'violet', 'pink'] as const;
export type PersonColor = (typeof PERSON_COLORS)[number];

export interface Person {
  id: number;
  name: string;
  color: PersonColor;
}

export interface Calendar {
  name: string;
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
  /** Whose it is, in the order of the list of people. */
  people: Person['id'][];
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
  /** In the order they were added. */
  people: Person[];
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
  /** In the order they were added. */
  people: Person[];
  /** Those in the configuration, each with the person it is linked to. */
  calendars: { name: string; personId: number | null }[];
}

/** Why the hub did not do as asked, in words for the person who asked. */
export interface Refusal {
  message: string;
  /** The entry to correct, if that is the reason. */
  field?: 'name' | 'color';
}

export interface Health {
  status: 'ok';
  version: string;
  /** The branch and commit that were deployed, or null if the hub runs from elsewhere. */
  deployed: string | null;
  weather: { lastRetrievedAt: string | null };
  calendars: { name: string; lastRetrievedAt: string | null }[];
}
