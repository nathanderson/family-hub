import { expect, test } from 'vitest';
import type { Chore, Person, Schedule, Turns } from './api.ts';
import {
  checkChore,
  fromNextTurn,
  isDue,
  listChore,
  listChores,
  nextDue,
  personOn,
  turnsFor,
  withoutPerson,
  type Completion,
} from './chores.ts';
import { addDays } from './days.ts';

const chore = (schedule: Schedule, more: Partial<Chore> = {}): Chore => ({
  id: 1,
  name: 'Trash',
  personIds: [],
  turns: null,
  turnsFrom: '2026-12-01',
  partOfDay: null,
  schedule,
  carryOver: true,
  startsOn: '2026-12-01',
  ...more,
});
const weekly = (on: 'tue' | 'fri', weeks = 1): Schedule => ({
  every: 'week',
  weeks,
  on: [on],
});

/** The due dates in a number of days from a date. */
const dueIn = (item: Chore, from: string, days: number) =>
  Array.from({ length: days }, (_, i) => addDays(from, i)).filter((date) => isDue(item, date));
const done = (dueOn: string, completedOn = dueOn): Completion => ({
  dueOn,
  since: dueOn,
  completedOn,
});

test('is due every day, but not before it starts', () => {
  const daily = chore({ every: 'day' }, { startsOn: '2026-12-30' });
  expect(dueIn(daily, '2026-12-28', 5)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']);
});

test('is due on the chosen weekdays', () => {
  const twice = chore({ every: 'week', weeks: 1, on: ['mon', 'thu'] });
  expect(dueIn(twice, '2026-12-28', 10)).toEqual(['2026-12-28', '2026-12-31', '2027-01-04']);
});

test('is due every second week, across a new year and changes of the clock', () => {
  const recycling = chore(weekly('tue', 2), { startsOn: '2026-12-22' });
  expect(dueIn(recycling, '2026-12-16', 40)).toEqual(['2026-12-22', '2027-01-05', '2027-01-19']);
  // March 14 and November 7 are when the clocks change.
  const year = dueIn(recycling, '2026-12-22', 365);
  expect(year).toHaveLength(27);
  for (const [i, date] of year.entries()) expect(date).toBe(addDays('2026-12-22', i * 14));
});

test('counts weeks from the first date, whichever of its days that is', () => {
  const both = chore({ every: 'week', weeks: 2, on: ['mon', 'fri'] }, { startsOn: '2027-01-08' });
  expect(dueIn(both, '2027-01-01', 25)).toEqual(['2027-01-08', '2027-01-18', '2027-01-22']);
});

test('is due on the last day of months that are too short', () => {
  const monthly = chore({ every: 'month', day: 31 });
  expect(dueIn(monthly, '2027-01-01', 121)).toEqual([
    '2027-01-31',
    '2027-02-28',
    '2027-03-31',
    '2027-04-30',
  ]);
  expect(dueIn(monthly, '2028-02-01', 29)).toEqual(['2028-02-29']);
  expect(dueIn(chore({ every: 'month', day: 29 }), '2027-02-01', 59)).toEqual([
    '2027-02-28',
    '2027-03-29',
  ]);
});

test('is due once', () => {
  const once = chore({ every: 'once', date: '2027-01-08' }, { startsOn: '2027-01-08' });
  expect(dueIn(once, '2027-01-01', 30)).toEqual(['2027-01-08']);
  expect(nextDue(once, '2027-01-08')).toBe('2027-01-08');
  expect(nextDue(once, '2027-01-09')).toBeNull();
});

test('finds the next date, however far it is', () => {
  const rare = chore(weekly('tue', 8), { startsOn: '2027-01-05' });
  expect(nextDue(rare, '2026-12-28')).toBe('2027-01-05');
  expect(nextDue(rare, '2027-01-06')).toBe('2027-03-02');
  expect(nextDue(chore({ every: 'month', day: 31 }), '2027-02-01')).toBe('2027-02-28');
});

test('drops a missed chore that starts fresh', () => {
  const dog = chore({ every: 'day' }, { carryOver: false });
  expect(listChore(dog, undefined, '2026-12-28')).toMatchObject({
    dueOn: '2026-12-28',
    overdueSince: null,
    done: false,
  });
  expect(listChore(chore(weekly('tue'), { carryOver: false }), undefined, '2026-12-30')).toBeNull();
});

test('keeps a missed chore that carries over, once, since the first day missed', () => {
  const trash = chore(weekly('tue'), { startsOn: '2026-12-15' });
  const on = (date: string, completion?: Completion) => listChore(trash, completion, date);
  expect(on('2026-12-14')).toBeNull();
  expect(on('2026-12-15')).toMatchObject({
    dueOn: '2026-12-15',
    overdueSince: null,
  });
  expect(on('2026-12-16')).toMatchObject({
    dueOn: '2026-12-15',
    overdueSince: '2026-12-15',
  });
  expect(on('2026-12-30')).toMatchObject({
    dueOn: '2026-12-29',
    overdueSince: '2026-12-15',
  });
  // On a day it is due again, it is still overdue.
  expect(on('2026-12-29')).toMatchObject({
    dueOn: '2026-12-29',
    overdueSince: '2026-12-15',
  });
  expect(on('2026-12-30', done('2026-12-22'))).toMatchObject({
    overdueSince: '2026-12-29',
  });
});

test('settles every missed day when it is done, and lists it until the day ends', () => {
  const trash = chore(weekly('tue'), { startsOn: '2026-12-15' });
  const completion = done('2026-12-29', '2026-12-30');
  expect(listChore(trash, completion, '2026-12-30')).toMatchObject({
    dueOn: '2026-12-29',
    overdueSince: null,
    done: true,
  });
  expect(listChore(trash, completion, '2026-12-31')).toBeNull();
  expect(listChore(trash, completion, '2027-01-05')).toMatchObject({
    dueOn: '2027-01-05',
    overdueSince: null,
    done: false,
  });
});

test('lists by part of the day, then by name', () => {
  const daily = { every: 'day' } as const;
  const listed = listChores(
    [
      chore(daily, { id: 1, name: 'Water plants' }),
      chore(daily, { id: 2, name: 'Feed the dog', partOfDay: 'evening' }),
      chore(daily, { id: 3, name: 'Make beds', partOfDay: 'morning' }),
      chore(daily, { id: 4, name: 'Feed the dog', partOfDay: 'morning' }),
      chore(daily, { id: 5, name: 'Homework', partOfDay: 'afternoon' }),
    ],
    new Map([[4, done('2026-12-28')]]),
    '2026-12-28',
  );
  expect(listed.map(({ id }) => id)).toEqual([4, 3, 5, 2, 1]);
});

const today = '2026-12-28';
const people: Person[] = [
  { id: 7, name: 'Reese', color: 'lime' },
  { id: 9, name: 'Colby', color: 'green' },
];
const rare = { personIds: [7, 9], schedule: weekly('tue', 2), startsOn: '2026-12-29' };
const once = { personIds: [7, 9], schedule: { every: 'once', date: '2027-01-08' } };
const entered = {
  name: '  Feed   the dog ',
  personIds: [7],
  partOfDay: 'morning',
  schedule: { every: 'day' },
  carryOver: false,
};
const check = (input: object, before?: Chore) =>
  checkChore({ ...entered, ...input }, { people, today, ...(before ? { before } : {}) });

test('tidies what was entered, and leaves out what does not belong', () => {
  expect(check({ schedule: { every: 'day', weeks: 3 }, extra: 1 })).toEqual({
    name: 'Feed the dog',
    personIds: [7],
    turns: null,
    turnsFrom: today,
    partOfDay: 'morning',
    schedule: { every: 'day' },
    carryOver: false,
    startsOn: today,
  });
  expect(check({ personIds: undefined, partOfDay: null })).toMatchObject({
    personIds: [],
    partOfDay: null,
  });
  expect(check({ schedule: { every: 'week', weeks: 1, on: ['fri', 'mon', 'fri'] } })).toMatchObject(
    {
      schedule: { on: ['mon', 'fri'] },
    },
  );
});

test.each([
  ['no name', { name: ' ' }, 'name'],
  ['a long name', { name: 'a'.repeat(61) }, 'name'],
  ['an unknown person', { personIds: [8] }, 'person'],
  ['turns for one person', { personIds: [7], turns: 'week' }, 'person'],
  ['turns for the same person twice', { personIds: [7, 7], turns: 'week' }, 'person'],
  ['several people without turns', { personIds: [7, 9] }, 'turns'],
  ['unknown turns', { personIds: [7, 9], turns: 'year' }, 'turns'],
  ['turns that would pass someone by', { ...rare, turns: 'week' }, 'turns'],
  ['turns for a chore that is due once', { ...once, turns: 'chore' }, 'turns'],
  ['no schedule', { schedule: undefined }, 'schedule'],
  ['an unknown schedule', { schedule: { every: 'year' } }, 'schedule'],
  ['no weekday', { schedule: { every: 'week', weeks: 1, on: [] } }, 'days'],
  ['an unknown weekday', { schedule: { every: 'week', weeks: 1, on: ['someday'] } }, 'days'],
  ['no weeks', { schedule: { every: 'week', weeks: 0, on: ['tue'] } }, 'schedule'],
  ['half a week', { schedule: { every: 'week', weeks: 1.5, on: ['tue'] } }, 'schedule'],
  ['no first date', { schedule: weekly('tue', 2) }, 'date'],
  ['a first date on another day', { schedule: weekly('tue', 2), startsOn: '2026-12-30' }, 'date'],
  ['a first date that has passed', { schedule: weekly('tue', 2), startsOn: '2026-12-22' }, 'date'],
  ['day 32', { schedule: { every: 'month', day: 32 } }, 'schedule'],
  ['a date that does not exist', { schedule: { every: 'once', date: '2027-02-30' } }, 'date'],
  ['a date that has passed', { schedule: { every: 'once', date: '2026-12-27' } }, 'date'],
  ['an unknown part of the day', { partOfDay: 'noon' }, 'partOfDay'],
  ['no choice for missed days', { carryOver: undefined }, 'carryOver'],
])('refuses %s', (_, input, field) => {
  expect(check(input)).toMatchObject({
    refusal: { field, message: expect.any(String) },
  });
});

test('refuses anything that is not a chore', () => {
  for (const input of [null, undefined, 'chore', 5, []]) {
    expect(checkChore(input, { people, today })).toHaveProperty('refusal');
  }
});

test('stays overdue when something other than its schedule changes', () => {
  const before = chore(weekly('tue'), { startsOn: '2026-12-15' });
  const same = { schedule: weekly('tue'), carryOver: true };
  expect(check(same, before)).toMatchObject({
    name: 'Feed the dog',
    startsOn: '2026-12-15',
  });
  const biweekly = chore(weekly('tue', 2), { startsOn: '2026-12-15' });
  expect(
    check({ schedule: weekly('tue', 2), startsOn: '2026-12-15', carryOver: true }, biweekly),
  ).toMatchObject({ startsOn: '2026-12-15' });
});

test('is no longer overdue after its schedule changes', () => {
  const before = chore(weekly('tue'), { startsOn: '2026-12-15' });
  const changed = check({ schedule: weekly('fri'), carryOver: true }, before) as Omit<Chore, 'id'>;
  expect(changed.startsOn).toBe(today);
  expect(listChore({ ...changed, id: 1 }, undefined, today)).toBeNull();
});

test('does not bring back days it dropped when it starts to carry over', () => {
  const before = chore(weekly('tue', 2), {
    startsOn: '2026-12-01',
    carryOver: false,
  });
  const changed = check(
    { schedule: weekly('tue', 2), startsOn: '2026-12-01', carryOver: true },
    before,
  ) as Omit<Chore, 'id'>;
  expect(listChore({ ...changed, id: 1 }, undefined, today)).toBeNull();
  // The weeks that count stay the same.
  expect(changed.startsOn).toBe('2026-12-29');
});

/** Reese is 1, Colby is 2 and Noa is 3. */
const inTurns = (schedule: Schedule, turns: Turns, from: string): Chore =>
  chore(schedule, { personIds: [1, 2, 3], turns, startsOn: from, turnsFrom: from });
const daily: Schedule = { every: 'day' };

/** Who does it, in the order of the due dates. */
const order = (item: Chore, from: string, days: number) =>
  dueIn(item, from, days).map((date) => personOn(item, date));

test('passes to the next person every time it is due', () => {
  expect(order(inTurns(daily, 'chore', '2026-12-28'), '2026-12-28', 5)).toEqual([1, 2, 3, 1, 2]);
  const twice = inTurns({ every: 'week', weeks: 1, on: ['mon', 'thu'] }, 'chore', '2026-12-28');
  expect(order(twice, '2026-12-28', 15)).toEqual([1, 2, 3, 1, 2]);
});

test('passes to the next person on Sundays, every week or two', () => {
  const week = inTurns(daily, 'week', '2026-12-30');
  expect(order(week, '2026-12-30', 26)).toEqual([
    ...Array(4).fill(1),
    ...Array(7).fill(2),
    ...Array(7).fill(3),
    ...Array(7).fill(1),
    2,
  ]);
  const two = inTurns(daily, 'twoWeeks', '2026-12-30');
  expect(order(two, '2026-12-30', 26)).toEqual([...Array(11).fill(1), ...Array(14).fill(2), 3]);
});

test('passes to the next person on the first of the month, across a new year', () => {
  const month = inTurns(daily, 'month', '2026-12-28');
  expect(
    ['2026-12-31', '2027-01-01', '2027-02-28', '2027-03-01'].map((d) => personOn(month, d)),
  ).toEqual([1, 2, 3, 1]);
});

test('gives everyone the same number of turns, for every schedule and length', () => {
  const schedules: Schedule[] = [
    daily,
    ...[1, 2, 3, 4, 5, 6, 7, 8].map((weeks) => weekly('tue', weeks)),
    { every: 'month', day: 31 },
  ];
  for (const schedule of schedules) {
    for (const turns of turnsFor(schedule)) {
      for (const personIds of [
        [1, 2],
        [1, 2, 3],
      ]) {
        const item = { ...inTurns(schedule, turns, '2026-12-29'), personIds };
        // Nobody is passed by: the next person to do it is always the next in the order.
        const who = order(item, '2026-12-29', 500).filter((id, i, all) => id !== all[i - 1]);
        expect(who.length).toBeGreaterThan(personIds.length);
        expect(who, `${JSON.stringify(schedule)} ${turns}`).toEqual(
          who.map((_, i) => personIds[i % personIds.length]),
        );
      }
    }
  }
});

test('starts the list with whoever is next, without changing any turn', () => {
  for (const turns of ['chore', 'week', 'twoWeeks', 'month'] as const) {
    for (const schedule of [daily, weekly('tue')]) {
      const item = inTurns(schedule, turns, '2026-12-29');
      for (const today of ['2026-12-28', '2026-12-30', '2027-01-07', '2027-02-14']) {
        const again = fromNextTurn(item, today);
        expect(again.personIds[0]).toBe(personOn(item, nextDue(item, today)!));
        // Earlier dates matter too, for chores that are overdue.
        expect(order(again, '2026-12-29', 150)).toEqual(order(item, '2026-12-29', 150));
      }
    }
  }
});

test('goes on with the others when a person is removed', () => {
  const week = inTurns(daily, 'week', '2026-12-28');
  const on = (item: Chore) =>
    ['2027-01-05', '2027-01-10', '2027-01-17'].map((date) => personOn(item, date));
  // It is Colby's week.
  expect(on(withoutPerson(week, 1, '2027-01-05'))).toEqual([2, 3, 2]);
  expect(on(withoutPerson(week, 2, '2027-01-05'))).toEqual([3, 1, 3]);
  const one = withoutPerson(withoutPerson(week, 1, '2027-01-05'), 2, '2027-01-05');
  expect(one).toMatchObject({ personIds: [3], turns: null });
  expect(withoutPerson(one, 3, '2027-01-05')).toMatchObject({ personIds: [], turns: null });
});

test('gives the first turn to the first person, whenever it is first due', () => {
  const changed = check({ personIds: [9, 7], turns: 'week', schedule: weekly('fri') });
  expect(changed).toMatchObject({ personIds: [9, 7], turns: 'week', turnsFrom: '2027-01-01' });
  // Next Sunday is in another week than today.
  const sunday = { every: 'week', weeks: 1, on: ['sun'] };
  expect(check({ personIds: [9, 7], turns: 'week', schedule: sunday })).toMatchObject({
    turnsFrom: '2027-01-03',
  });
});

test('keeps the turns when something else changes, and restarts them when they change', () => {
  const before = {
    ...inTurns(daily, 'twoWeeks', '2026-12-20'),
    personIds: [7, 9],
  };
  const same = { schedule: daily, turns: 'twoWeeks', personIds: [7, 9] };
  expect(check(same, before)).toMatchObject({ turnsFrom: '2026-12-20' });
  expect(check({ ...same, carryOver: true }, before)).toMatchObject({ turnsFrom: '2026-12-20' });
  expect(check({ ...same, personIds: [9, 7] }, before)).toMatchObject({ turnsFrom: today });
  expect(check({ ...same, turns: 'week' }, before)).toMatchObject({ turnsFrom: today });
});
