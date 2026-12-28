import { expect, test } from 'vitest';
import type { Chore, Schedule, Turns } from '../shared/api.ts';
import { ordinal, planText, scheduleText, whenText } from './chore-words.ts';
import { samplePeople } from './test-data.ts';

const today = '2026-12-28';
const plan = (schedule: Schedule, changes: Partial<Chore> = {}) =>
  planText(
    {
      name: 'Trash',
      personIds: [],
      turns: null,
      turnsFrom: today,
      partOfDay: null,
      schedule,
      carryOver: true,
      startsOn: today,
      ...changes,
    },
    samplePeople(),
    today,
  );

test.each<[Schedule, string]>([
  [{ every: 'day' }, 'Every day'],
  [{ every: 'week', weeks: 1, on: ['tue'] }, 'Every week on Tuesday'],
  [{ every: 'week', weeks: 2, on: ['mon', 'thu'] }, 'Every 2 weeks on Mon and Thu'],
  [{ every: 'week', weeks: 1, on: ['sun', 'wed', 'sat'] }, 'Every week on Sun, Wed, and Sat'],
  [{ every: 'month', day: 22 }, 'Every month on the 22nd'],
  [{ every: 'once', date: '2027-01-08' }, 'Once, on Friday, January 8'],
])('says %j', (schedule, text) => {
  expect(scheduleText(schedule)).toBe(text);
  expect(whenText({ schedule, partOfDay: 'evening' })).toBe(`${text}, evening`);
});

test('says ordinals', () => {
  expect([1, 2, 3, 4, 11, 12, 13, 21, 23, 31].map(ordinal).join(' ')).toBe(
    '1st 2nd 3rd 4th 11th 12th 13th 21st 23rd 31st',
  );
});

test('says the next date', () => {
  expect(plan({ every: 'day' })).toBe('Every day, next today');
  expect(plan({ every: 'week', weeks: 2, on: ['tue'] }, { startsOn: '2027-01-05' })).toBe(
    'Every 2 weeks on Tuesday, next on January 5',
  );
  expect(plan({ every: 'month', day: 31 })).toBe(
    'Every month on the 31st, or the last day, next on December 31',
  );
  expect(plan({ every: 'once', date: '2027-01-08' })).toBe('Once, on Friday, January 8');
});

test.each<[Turns, string]>([
  ['chore', 'Reese next, then Colby, then Noa.'],
  ['week', 'Reese this week, then Colby, then Noa. Turns change on Sunday.'],
  ['twoWeeks', 'Reese next, then Colby, then Noa. Turns change every second Sunday.'],
  ['month', 'Reese next, then Colby, then Noa. Turns change on the 1st.'],
])('says turns that last a %s', (turns, text) => {
  expect(plan({ every: 'day' }, { personIds: [3, 4, 5], turns })).toBe(
    `Every day, next today. ${text}`,
  );
});

test('does not say this week when the first turn is later', () => {
  const schedule: Schedule = { every: 'week', weeks: 1, on: ['sun'] };
  expect(plan(schedule, { personIds: [4, 3], turns: 'week' })).toBe(
    'Every week on Sunday, next on January 3. Colby next, then Reese. Turns change on Sunday.',
  );
});
