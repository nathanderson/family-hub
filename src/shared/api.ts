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
  /** ISO 8601 times. */
  sunrise: string | null;
  sunset: string | null;
  /** The highest of the day. */
  uvIndex: number | null;
}

export interface HourForecast {
  /** When the hour starts, as an ISO 8601 time. */
  time: string;
  condition: Condition;
  isDay: boolean;
  temperature: number;
  precipitationChance: number | null;
}

export interface Weather {
  /** When the hub retrieved this, as an ISO 8601 time. */
  fetchedAt: string;
  /** Details that the source did not give are null. */
  current: {
    temperature: number;
    condition: Condition;
    isDay: boolean;
    feelsLike: number | null;
    /** Percentage. */
    humidity: number | null;
    /** In miles per hour with Fahrenheit, and in kilometers per hour with Celsius. */
    wind: number | null;
  };
  days: DayForecast[];
  /** The hours from the last update on, for longer than the weather is shown without a new one. */
  hours: HourForecast[];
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

/** What an address leads to. The address itself is never sent. */
export interface CalendarCheck {
  /** Such as "calendar.google.com". */
  site: string;
  /** What the calendar calls itself, if it does and the hub has retrieved it. */
  feedName: string | null;
}

export interface ManagedCalendar extends CalendarCheck {
  id: number;
  name: string;
  /** Whose all of its events are, or null for nobody's in particular. */
  personId: number | null;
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

export const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
export type Weekday = (typeof WEEKDAYS)[number];

/** When a task is due. All dates are YYYY-MM-DD, in the household's time zone. */
export type Schedule =
  | { every: 'day' }
  | { every: 'week'; weeks: number; on: Weekday[] }
  /** In a month without that day, the last one counts. */
  | { every: 'month'; day: number }
  | { every: 'once'; date: string }
  /** Listed every day until it is done. */
  | { every: 'undated' };

export const PARTS_OF_DAY = ['morning', 'afternoon', 'evening'] as const;
export type PartOfDay = (typeof PARTS_OF_DAY)[number];

/** How long a turn lasts: one time that the task is due, a week, two weeks or a month. */
export const TURNS = ['time', 'week', 'twoWeeks', 'month'] as const;
export type Turns = (typeof TURNS)[number];

export interface Task {
  id: number;
  name: string;
  /** Nobody when it is for anyone. Several take turns in this order. */
  personIds: Person['id'][];
  /** Null unless several people take turns. */
  turns: Turns | null;
  /** The first person's turn includes this date. */
  turnsFrom: string;
  /** Null when it is for any time. */
  partOfDay: PartOfDay | null;
  schedule: Schedule;
  /** Whether it stays listed as overdue until it is done, or is dropped when its day ends. */
  carryOver: boolean;
  /** It is never due before this. With several weeks between, this is in one that counts. */
  startsOn: string;
}

/** A task as the display lists it for a day. */
export interface ListedTask extends Pick<Task, 'id' | 'name' | 'partOfDay'> {
  /** Whose turn it is, or null when it is for anyone. */
  personId: Person['id'] | null;
  /** The latest date it was due, which checking it off names. */
  dueOn: string;
  /** Whether it has no due date. `dueOn` is then the day it was set up. */
  undated: boolean;
  /** The first date that was missed, if any. */
  overdueSince: string | null;
  done: boolean;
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
  tasks: {
    /** The day they are for. The display must not present them as another day's. */
    date: string;
    /** Whether any have been set up, due or not. */
    exist: boolean;
    /** By part of the day, then by name. */
    listed: ListedTask[];
  };
  /** Where phones on the home network can manage the lists. */
  manageUrl: string;
}

/** What the phone page manages. */
export interface ManageState {
  meals: Meal[];
  /** In the order they were added. */
  people: Person[];
  /** In the order they were added. */
  calendars: ManagedCalendar[];
  /** In alphabetical order, without one-time tasks that are over. People who take turns start with whoever is next. */
  tasks: Task[];
  /** The date in the household's time zone. */
  today: string;
}

/** Why the hub did not do as asked, in words for the person who asked. */
export interface Refusal {
  message: string;
  /** The entry to correct, if that is the reason. */
  field?: 'name' | 'address' | 'color' | 'person' | 'turns' | 'schedule' | 'days' | 'date' | 'partOfDay' | 'carryOver';
}

export interface Health {
  status: 'ok';
  version: string;
  /** The branch and commit that were deployed, or null if the hub runs from elsewhere. */
  deployed: string | null;
  weather: { lastRetrievedAt: string | null };
  calendars: { name: string; lastRetrievedAt: string | null }[];
}
