import type { Calendar, CalendarEvent, HubState, ListedTask, Person, Weather } from '../shared/api.ts';

/** 10:42 AM on Friday, December 25 in New York, as on the designed screens. */
export const NOW = Date.parse('2026-12-25T15:42:00Z');
export const minutes = (count: number) => count * 60_000;

const day = (
  date: string,
  condition: Weather['current']['condition'],
  high: number,
  low: number,
  precipitationChance: number | null,
) => ({
  date,
  condition,
  high,
  low,
  precipitationChance,
  sunrise: `${date}T12:18:00.000Z`,
  sunset: `${date}T21:34:00.000Z`,
  uvIndex: 1.65,
});

export function sampleState(changes: Partial<HubState> = {}): HubState {
  return {
    version: 'v1',
    settings: {
      locationName: 'Home',
      timeZone: 'America/New_York',
      temperatureUnit: 'fahrenheit',
      clockFormat: '12h',
    },
    weather: sampleWeather(),
    calendars: sampleCalendars(),
    events: sampleEvents(),
    people: [],
    meals: [],
    dinners: [],
    tasks: { date: '2026-12-25', exist: false, listed: [] },
    manageUrl: 'http://family-hub.local:5173/manage',
    ...changes,
  };
}

export const sampleCalendars = (): Calendar[] => {
  const lastUpdated = new Date(NOW - minutes(3)).toISOString();
  return [
    { name: 'Family', lastUpdated },
    { name: 'Soccer', lastUpdated },
  ];
};

export const samplePeople = (): Person[] => [
  { id: 1, name: 'Nathan', color: 'teal' },
  { id: 2, name: 'Lindsey', color: 'coral' },
  { id: 3, name: 'Reese', color: 'lime' },
  { id: 4, name: 'Colby', color: 'green' },
  { id: 5, name: 'Noa', color: 'violet' },
];

const timed = (calendar: number, title: string, start: string, end: string, place?: string) => ({
  id: `${title} ${start}`,
  calendar,
  title,
  place: place ?? null,
  allDay: false,
  start: new Date(`${start}-05:00`).toISOString(),
  end: new Date(`${end}-05:00`).toISOString(),
  people: [],
});

export const sampleEvents = (): CalendarEvent[] => [
  {
    ...timed(0, 'Christmas', '2026-12-25T00:00', '2026-12-25T00:00'),
    allDay: true,
    start: '2026-12-25',
    end: '2026-12-26',
  },
  timed(0, 'Breakfast', '2026-12-25T08:00', '2026-12-25T09:00'),
  timed(0, 'Dinner', '2026-12-25T16:00', '2026-12-25T18:00', 'Grandma’s house'),
  timed(0, 'Flight to Denver', '2026-12-25T22:00', '2026-12-26T02:15', 'Terminal B'),
  timed(1, 'Winter tournament', '2026-12-26T09:00', '2026-12-26T10:30', 'Field 2'),
  timed(1, 'Practice', '2026-12-28T16:00', '2026-12-28T17:00'),
];

/** Gives events to people by title, such as `{ Practice: [3] }`. */
export const withPeople = (events: CalendarEvent[], whose: Record<string, number[]>): CalendarEvent[] =>
  events.map((event) => ({ ...event, people: whose[event.title] ?? [] }));

/** More on Christmas Day, by default too many for Home and for Our Week. */
export const busyEvents = (visits = 12): CalendarEvent[] => [
  ...sampleEvents(),
  ...Array.from({ length: visits }, (_, i) =>
    timed(i % 2, `Visit ${i + 1}`, `2026-12-25T${12 + Math.floor(i / 2)}:15`, `2026-12-25T${12 + Math.floor(i / 2)}:45`),
  ),
];

/** 24 clear hours from the start of this one, one degree colder each, with daylight until 5 PM. */
export const sampleHours = (now: number): Weather['hours'] =>
  Array.from({ length: 24 }, (_, i) => {
    const time = new Date(Math.floor(now / minutes(60)) * minutes(60) + i * minutes(60));
    return {
      time: time.toISOString(),
      condition: 'clear' as const,
      isDay: time.getUTCHours() >= 12 && time.getUTCHours() < 22,
      temperature: 50 - i,
      precipitationChance: i,
    };
  });

export function sampleWeather(changes: Partial<Weather> = {}): Weather {
  return {
    fetchedAt: new Date(NOW - minutes(2)).toISOString(),
    current: {
      temperature: 47.6,
      condition: 'partly',
      isDay: true,
      feelsLike: 42.3,
      humidity: 61,
      wind: 8.7,
    },
    days: [
      day('2026-12-25', 'partly', 54.1, 36.9, 10),
      day('2026-12-26', 'cloudy', 51.2, 39.4, 20),
      day('2026-12-27', 'rain', 47, 38, 85),
      day('2026-12-28', 'partly', 51.8, 33.7, 5),
      day('2026-12-29', 'clear', 56.3, 36.1, 0),
      day('2026-12-30', 'snow', 38.9, 28.4, null),
      day('2026-12-31', 'cloudy', 44, 30, 15),
      day('2027-01-01', 'clear', 41, 27, 5),
    ],
    hours: sampleHours(NOW),
    ...changes,
  };
}

/** Tasks for Christmas Day: two for the morning, one of them done, and one that is overdue. */
export const sampleTasks = (): ListedTask[] => {
  const task = (id: number, name: string, changes: Partial<ListedTask> = {}): ListedTask => ({
    id,
    name,
    personId: null,
    partOfDay: null,
    dueOn: '2026-12-25',
    undated: false,
    overdueSince: null,
    done: false,
    ...changes,
  });
  return [
    task(1, 'Feed the dog', { personId: 3, partOfDay: 'morning', done: true }),
    task(2, 'Make beds', { partOfDay: 'morning' }),
    task(3, 'Feed the dog', { personId: 5, partOfDay: 'evening' }),
    task(4, 'Take out the trash', {
      personId: 2,
      dueOn: '2026-12-22',
      overdueSince: '2026-12-22',
    }),
    task(5, 'Water the plants'),
  ];
};
