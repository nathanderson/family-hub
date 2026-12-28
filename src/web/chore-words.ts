/** Says in words when a chore is due and whose turn it is. */
import { WEEKDAYS, type Chore, type Person, type Schedule, type Turns } from '../shared/api.ts';
import { isSameWeek, nextDue } from '../shared/chores.ts';
import { addDays } from '../shared/days.ts';
import { longDate, weekdayOf } from './local-time.ts';

const allOf = new Intl.ListFormat('en-US');

/** January 4, 1970 was a Sunday. */
const nameOfDay = (index: number, length: 'long' | 'short') =>
  weekdayOf(addDays('1970-01-04', index), length);
export const WEEKDAY_NAMES = WEEKDAYS.map((day, i) => ({ day, name: nameOfDay(i, 'long') }));

export function ordinal(day: number): string {
  const ending = { one: 'st', two: 'nd', few: 'rd' } as Record<string, string>;
  return day + (ending[new Intl.PluralRules('en-US', { type: 'ordinal' }).select(day)] ?? 'th');
}

/** Such as "Every 2 weeks on Tuesday". */
export function scheduleText(schedule: Schedule): string {
  switch (schedule.every) {
    case 'day':
      return 'Every day';
    case 'week': {
      const { weeks, on } = schedule;
      const length = on.length > 1 ? 'short' : 'long';
      const days = allOf.format(on.map((day) => nameOfDay(WEEKDAYS.indexOf(day), length)));
      return `Every ${weeks === 1 ? 'week' : `${weeks} weeks`} on ${days}`;
    }
    case 'month':
      return `Every month on the ${ordinal(schedule.day)}`;
    case 'once':
      return `Once, on ${weekdayOf(schedule.date)}, ${longDate(schedule.date)}`;
  }
}

/** For the list of chores, such as "Every day, morning". */
export const whenText = ({ schedule, partOfDay }: Pick<Chore, 'schedule' | 'partOfDay'>) =>
  scheduleText(schedule) + (partOfDay ? `, ${partOfDay}` : '');

const CHANGES: Record<Turns, string> = {
  chore: '',
  week: ' Turns change on Sunday.',
  twoWeeks: ' Turns change every second Sunday.',
  month: ' Turns change on the 1st.',
};

/** The whole plan, with the next date and the turns, as the form repeats it before saving. */
export function planText(chore: Omit<Chore, 'id'>, people: Person[], today: string): string {
  const { schedule, turns, personIds } = chore;
  const next = nextDue(chore, today);
  let text = scheduleText(schedule);
  if (schedule.every === 'month' && schedule.day > 28) text += ', or the last day';
  if (next && schedule.every !== 'once') {
    text += next === today ? ', next today' : `, next on ${longDate(next)}`;
  }
  if (!turns) return text;
  const [first, ...others] = personIds.map((id) => people.find((person) => person.id === id)?.name);
  const start = turns === 'week' && next && isSameWeek(next, today) ? 'this week' : 'next';
  return `${text}. ${first} ${start}${others.map((name) => `, then ${name}`).join('')}.${CHANGES[turns]}`;
}
