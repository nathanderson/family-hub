import { expect, test } from 'vitest';
import type { Calendar, CalendarEvent } from '../shared/api.ts';
import { addDays, daysFrom } from '../shared/days.ts';
import { eventsLeft, eventsOn, isCovered, mostUseful, outOfDate } from './schedule.ts';

const HOME = 'America/New_York';
const at = (time: string) => Date.parse(`${time}-05:00`);

const timed = (title: string, start: string, end: string, calendar = 0): CalendarEvent => ({
  id: title,
  calendar,
  title,
  place: null,
  allDay: false,
  start: new Date(at(start)).toISOString(),
  end: new Date(at(end)).toISOString(),
});
const allDay = (title: string, start: string, end: string): CalendarEvent => ({
  ...timed(title, '2026-12-25T00:00', '2026-12-25T00:00'),
  allDay: true,
  start,
  end,
});
const on = (date: string, ...events: CalendarEvent[]) =>
  eventsOn(date, events, HOME).map(({ event, start, end }) => [event.title, start, end]);

test('adds days across a new year and daylight saving changes', () => {
  expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
  expect(addDays('2026-03-07', 2)).toBe('2026-03-09');
});

test('lists a week from any day', () => {
  expect(daysFrom('2026-12-29')).toEqual([
    '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04',
  ]);
});

test('leaves out events that have ended first, then the latest', () => {
  const day = eventsOn(
    '2026-12-25',
    [
      allDay('Christmas', '2026-12-25', '2026-12-26'),
      timed('Run', '2026-12-25T07:00', '2026-12-25T08:00'),
      timed('Breakfast', '2026-12-25T09:00', '2026-12-25T10:00'),
      timed('Lunch', '2026-12-25T12:00', '2026-12-25T13:00'),
      timed('Dinner', '2026-12-25T16:00', '2026-12-25T18:00'),
    ],
    HOME,
  );
  const some = (count: number) =>
    mostUseful(day, count, at('2026-12-25T10:42')).map(({ event }) => event.title);
  expect(some(5)).toHaveLength(5);
  expect(some(4)).toEqual(['Christmas', 'Breakfast', 'Lunch', 'Dinner']);
  expect(some(2)).toEqual(['Christmas', 'Lunch']);
});

test('puts all-day events first, then the others by start time', () => {
  const flight = timed('Flight', '2026-12-24T22:00', '2026-12-25T06:00');
  expect(
    on(
      '2026-12-25',
      timed('Dinner', '2026-12-25T16:00', '2026-12-25T18:00'),
      timed('Breakfast', '2026-12-25T09:00', '2026-12-25T10:00'),
      flight,
      allDay('Christmas', '2026-12-25', '2026-12-26'),
    ),
  ).toEqual([
    ['Christmas', null, null],
    ['Flight', null, at('2026-12-25T06:00')],
    ['Breakfast', at('2026-12-25T09:00'), at('2026-12-25T10:00')],
    ['Dinner', at('2026-12-25T16:00'), at('2026-12-25T18:00')],
  ]);
});

test('shows an all-day event on each of its days', () => {
  const trip = allDay('Trip', '2026-12-25', '2026-12-28');
  const days = ['2026-12-24', '2026-12-25', '2026-12-27', '2026-12-28'];
  expect(days.map((date) => on(date, trip).length)).toEqual([0, 1, 1, 0]);
});

test('splits a long event into its start, whole days and end', () => {
  const camp = timed('Camp', '2026-12-25T17:00', '2026-12-27T11:00');
  expect(on('2026-12-24', camp)).toEqual([]);
  expect(on('2026-12-25', camp)).toEqual([['Camp', at('2026-12-25T17:00'), null]]);
  expect(on('2026-12-26', camp)).toEqual([['Camp', null, null]]);
  expect(on('2026-12-27', camp)).toEqual([['Camp', null, at('2026-12-27T11:00')]]);
});

test('keeps an event that ends at midnight on its own day', () => {
  const party = timed('Party', '2026-12-25T20:00', '2026-12-26T00:00');
  expect(on('2026-12-25', party)).toEqual([
    ['Party', at('2026-12-25T20:00'), at('2026-12-26T00:00')],
  ]);
  expect(on('2026-12-26', party)).toEqual([]);
  const whole = timed('Whole day', '2026-12-25T00:00', '2026-12-26T00:00');
  expect(on('2026-12-25', whole)).toEqual([['Whole day', null, null]]);
});

test('shows an event with no length', () => {
  const reminder = timed('Reminder', '2026-12-25T00:00', '2026-12-25T00:00');
  expect(on('2026-12-25', reminder)).toHaveLength(1);
  expect(on('2026-12-24', reminder)).toHaveLength(0);
});

test('drops events from today as they end, and moves on at midnight', () => {
  const events = [
    allDay('Christmas', '2026-12-25', '2026-12-26'),
    timed('Dinner', '2026-12-25T16:00', '2026-12-25T18:00'),
    timed('Flight', '2026-12-25T22:00', '2026-12-26T06:00'),
  ];
  const left = (time: string) => eventsLeft(at(time), events, HOME).map(({ event }) => event.title);
  expect(left('2026-12-25T17:59')).toEqual(['Christmas', 'Dinner', 'Flight']);
  expect(left('2026-12-25T18:00')).toEqual(['Christmas', 'Flight']);
  expect(left('2026-12-25T23:59')).toEqual(['Christmas', 'Flight']);
  expect(left('2026-12-26T00:00')).toEqual(['Flight']);
  expect(left('2026-12-26T06:00')).toEqual([]);
});

const calendar = (name: string, lastUpdated: number | null): Calendar => ({
  name,
  color: 'teal',
  lastUpdated: lastUpdated === null ? null : new Date(lastUpdated).toISOString(),
});

test('names calendars only after more than 2 hours, or when never retrieved', () => {
  const now = at('2026-12-25T12:00');
  const since = at('2026-12-25T10:00');
  const calendars = [calendar('Family', since), calendar('Work', null)];
  expect(outOfDate(calendars, now)).toEqual([{ name: 'Work', since: null }]);
  expect(outOfDate(calendars, now + 1)).toEqual([
    { name: 'Family', since },
    { name: 'Work', since: null },
  ]);
});

test('knows how far each calendar reaches', () => {
  const updated = calendar('Family', at('2026-12-25T23:00'));
  expect(isCovered('2027-01-01', [updated], HOME)).toBe(true);
  expect(isCovered('2027-01-02', [updated], HOME)).toBe(false);
  expect(isCovered('2026-12-25', [updated, calendar('Work', null)], HOME)).toBe(false);
});
