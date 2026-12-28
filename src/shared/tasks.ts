import {
  PARTS_OF_DAY,
  TURNS,
  WEEKDAYS,
  type Task,
  type ListedTask,
  type Person,
  type Refusal,
  type Schedule,
  type Turns,
} from './api.ts';
import { addDays, daysBetween } from './days.ts';
import { checkName } from './names.ts';

export const LONGEST_TASK_NAME = 60;
/** How many weeks apart a task can be. */
export const MOST_WEEKS = 8;

type Timing = Pick<Task, 'schedule' | 'startsOn'>;

/** A record that a task was done. */
export interface Completion {
  /** The due date it was for. Dates before it count as settled too. */
  dueOn: string;
  /** The first date that it settled, which says whose turn it was. */
  since: string;
  completedOn: string;
}

const weekdayNumber = (date: string) => new Date(date).getUTCDay();
const weekOf = (date: string) => addDays(date, -weekdayNumber(date));
export const isSameWeek = (a: string, b: string) => weekOf(a) === weekOf(b);

function lastDayOfMonth(date: string): number {
  const [year, month] = date.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function isDue({ schedule, startsOn }: Timing, date: string): boolean {
  if (date < startsOn) return false;
  switch (schedule.every) {
    case 'day':
      return true;
    case 'week':
      return (
        schedule.on.includes(WEEKDAYS[weekdayNumber(date)]!) &&
        (daysBetween(weekOf(startsOn), weekOf(date)) / 7) % schedule.weeks === 0
      );
    case 'month':
      return Number(date.slice(8)) === Math.min(schedule.day, lastDayOfMonth(date));
    case 'once':
      return date === schedule.date;
    case 'undated':
      return date === startsOn;
  }
}

/** The only date of a task that does not repeat, or null if it does. */
const onlyDate = ({ schedule, startsOn }: Timing) =>
  schedule.every === 'once' ? schedule.date : schedule.every === 'undated' ? startsOn : null;

/** No schedule has more days than this from one due date to the next. */
const longestGap = ({ schedule }: Timing) =>
  schedule.every === 'week' ? schedule.weeks * 7 + 6 : 31;

/** The first due date on or after a date, or null if there is none. */
export function nextDue(timing: Timing, from: string): string | null {
  const { startsOn } = timing;
  const only = onlyDate(timing);
  if (only) return only >= from ? only : null;
  const first = from > startsOn ? from : startsOn;
  for (let i = 0; i <= longestGap(timing); i++) {
    const date = addDays(first, i);
    if (isDue(timing, date)) return date;
  }
  return null;
}

/** The last due date up to and including a date, or null if there is none. */
function latestDue(timing: Timing, upTo: string): string | null {
  const { startsOn } = timing;
  const only = onlyDate(timing);
  if (only) return only <= upTo ? only : null;
  for (let i = 0; i <= longestGap(timing); i++) {
    const date = addDays(upTo, -i);
    if (date < startsOn) return null;
    if (isDue(timing, date)) return date;
  }
  return null;
}

/** The turns that a schedule can have. A shorter one would pass some people by, always the same. */
export function turnsFor(schedule: Schedule): readonly Turns[] {
  switch (schedule.every) {
    case 'day':
      return TURNS;
    case 'week':
      if (schedule.weeks === 1) return TURNS;
      if (schedule.weeks === 2) return ['time', 'twoWeeks', 'month'];
      return schedule.weeks <= 4 ? ['time', 'month'] : ['time'];
    case 'month':
      return ['time', 'month'];
    case 'once':
    case 'undated':
      return [];
  }
}

const monthNumber = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7));

/** How many times it is due from one date up to another, which is not included. */
function timesDue(timing: Timing, from: string, to: string): number {
  let count = 0;
  for (let date = from; date < to; date = addDays(date, 1)) if (isDue(timing, date)) count++;
  return count;
}

/** How many turns after the first one a date is. Dates before the first give negative numbers. */
function turnNumber(task: Task, date: string): number {
  const { turns, turnsFrom } = task;
  const weeks = daysBetween(weekOf(turnsFrom), weekOf(date)) / 7;
  switch (turns) {
    case null:
      return 0;
    case 'time':
      return date < turnsFrom
        ? -timesDue(task, date, turnsFrom)
        : timesDue(task, turnsFrom, date);
    case 'week':
      return weeks;
    case 'twoWeeks':
      return Math.floor(weeks / 2);
    case 'month':
      return monthNumber(date) - monthNumber(turnsFrom);
  }
}

function personIndex(task: Task, date: string): number {
  const { length } = task.personIds;
  return ((turnNumber(task, date) % length) + length) % length;
}

/** Whose turn a due date is, or null when it is for anyone. */
export const personOn = (task: Task, date: string): Person['id'] | null =>
  task.personIds.length > 0 ? task.personIds[personIndex(task, date)]! : null;

/** The same turns, written so that the list starts with whoever is next. */
export function fromNextTurn(task: Task, today: string): Task {
  if (!task.turns) return task;
  const next = nextDue(task, today) ?? today;
  const index = personIndex(task, next);
  // Two weeks start where they did, so that nobody's turn becomes longer.
  const turnsFrom =
    task.turns === 'twoWeeks'
      ? addDays(weekOf(task.turnsFrom), turnNumber(task, next) * 14)
      : next;
  return {
    ...task,
    personIds: [...task.personIds.slice(index), ...task.personIds.slice(0, index)],
    turnsFrom,
  };
}

/** A task after a person is removed. Others go on taking turns, and without any it is for anyone. */
export function withoutPerson(task: Task, personId: Person['id'], today: string): Task {
  const from = fromNextTurn(task, today);
  const personIds = from.personIds.filter((id) => id !== personId);
  return { ...from, personIds, turns: personIds.length > 1 ? from.turns : null };
}

/** A task as it is listed on a day, or null if it is not. */
export function listTask(
  task: Task,
  completion: Completion | undefined,
  today: string,
): ListedTask | null {
  const { id, name, partOfDay, carryOver } = task;
  const undated = task.schedule.every === 'undated';
  const latest = latestDue(task, today);
  const listed = (dueOn: string, since: string, done: boolean): ListedTask => ({
    id,
    name,
    // Whoever missed it keeps it until it is done, even if the next turn has started.
    personId: personOn(task, since),
    partOfDay,
    dueOn,
    undated,
    overdueSince: !done && !undated && since < today ? since : null,
    done,
  });
  if (latest && (!completion || completion.dueOn < latest)) {
    if (!carryOver) return latest === today ? listed(today, today, false) : null;
    const missed = nextDue(task, completion ? addDays(completion.dueOn, 1) : task.startsOn);
    return listed(latest, missed ?? latest, false);
  }
  // What was done today stays until the day ends, even if it had been due before.
  return completion && (completion.dueOn === today || completion.completedOn === today)
    ? listed(completion.dueOn, completion.since, true)
    : null;
}

/** Whether it does not repeat and will not be listed again, because it was done or dropped. */
export const isOver = (task: Task, completion: Completion | undefined, today: string): boolean =>
  onlyDate(task) !== null &&
  nextDue(task, today) === null &&
  listTask(task, completion, today) === null;

const partOrder = ({ partOfDay }: Pick<Task, 'partOfDay'>) =>
  partOfDay ? PARTS_OF_DAY.indexOf(partOfDay) : PARTS_OF_DAY.length;
const order = new Intl.Collator('en', { numeric: true });

export const byNameAndPart = (a: Task, b: Task) =>
  order.compare(a.name, b.name) || partOrder(a) - partOrder(b) || a.id - b.id;

/** The tasks for a day: morning, afternoon, evening, then those for any time. */
export const listTasks = (
  tasks: readonly Task[],
  completions: ReadonlyMap<number, Completion>,
  today: string,
): ListedTask[] =>
  tasks
    .map((task) => listTask(task, completions.get(task.id), today))
    .filter((task) => task !== null)
    .sort((a, b) => partOrder(a) - partOrder(b) || order.compare(a.name, b.name) || a.id - b.id);

const isDate = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(value)) &&
  addDays(value, 0) === value;

const isWhole = (value: unknown, least: number, most: number): value is number =>
  Number.isInteger(value) && (value as number) >= least && (value as number) <= most;

const refuse = (field: NonNullable<Refusal['field']>, message: string) => ({
  refusal: { message, field },
});

function checkSchedule(input: unknown): Schedule | { refusal: Refusal } {
  const entered = (typeof input === 'object' && input !== null ? input : {}) as Record<
    string,
    unknown
  >;
  switch (entered.every) {
    case 'day':
      return { every: 'day' };
    case 'week': {
      if (!isWhole(entered.weeks, 1, MOST_WEEKS)) {
        return refuse('schedule', `Choose every 1 to ${MOST_WEEKS} weeks.`);
      }
      const chosen: unknown[] = Array.isArray(entered.on) ? entered.on : [];
      const on = WEEKDAYS.filter((day) => chosen.includes(day));
      if (on.length === 0) return refuse('days', 'Choose at least one day.');
      return { every: 'week', weeks: entered.weeks, on };
    }
    case 'month':
      if (!isWhole(entered.day, 1, 31)) return refuse('schedule', 'Choose a day of the month.');
      return { every: 'month', day: entered.day };
    case 'once':
      if (!isDate(entered.date)) return refuse('date', 'Choose a date.');
      return { every: 'once', date: entered.date };
    case 'undated':
      return { every: 'undated' };
    default:
      return refuse('schedule', 'Choose when it is due.');
  }
}

/**
 * Tidies what was entered for a task, or says what to correct. The hub and the phone page both use
 * this, so they agree. Two tasks can have the same name, such as one for the morning and one for
 * the evening.
 */
export function checkTask(
  input: unknown,
  { people, today, before }: { people: readonly Person[]; today: string; before?: Task },
): Omit<Task, 'id'> | { refusal: Refusal } {
  const entered = (typeof input === 'object' && input !== null ? input : {}) as Record<
    string,
    unknown
  >;
  const named = checkName(entered.name, [], {
    thing: 'task',
    longest: LONGEST_TASK_NAME,
  });
  if ('problem' in named) return refuse('name', named.problem);

  const chosen: unknown[] = Array.isArray(entered.personIds) ? entered.personIds : [];
  const personIds = [...new Set(chosen)].flatMap(
    (chosenId) => people.find(({ id }) => id === chosenId)?.id ?? [],
  );
  if (personIds.length < chosen.length) {
    return refuse('person', 'Someone you chose is no longer in the list.');
  }
  if (entered.turns != null && personIds.length < 2) {
    return refuse('person', 'Choose at least two people to take turns.');
  }

  const schedule = checkSchedule(entered.schedule);
  if ('refusal' in schedule) return schedule;
  const sameSchedule = before && JSON.stringify(before.schedule) === JSON.stringify(schedule);

  const turns = turnsFor(schedule).find((known) => known === entered.turns) ?? null;
  if (personIds.length > 1 && !turns) return refuse('turns', 'Choose how long a turn lasts.');

  // Without a date there is no day to belong to a part of, or to miss.
  const undated = schedule.every === 'undated';
  const partOfDay = undated ? null : (entered.partOfDay ?? null);
  const part = PARTS_OF_DAY.find((known) => known === partOfDay) ?? null;
  if (part !== partOfDay) return refuse('partOfDay', 'Choose a part of the day.');
  const carryOver = undated || entered.carryOver;
  if (typeof carryOver !== 'boolean') {
    return refuse('carryOver', 'Choose what happens if it isn’t done.');
  }

  // A new schedule applies from today, which also settles what was overdue.
  let startsOn = today;
  if (schedule.every === 'once') {
    startsOn = schedule.date;
  } else if (schedule.every === 'week' && schedule.weeks > 1) {
    if (!isDate(entered.startsOn)) return refuse('date', 'Choose the first date.');
    startsOn = entered.startsOn;
    if (!schedule.on.includes(WEEKDAYS[weekdayNumber(startsOn)]!)) {
      return refuse('date', 'Choose a first date that is on one of these days.');
    }
  } else if (sameSchedule) {
    startsOn = before.startsOn;
  }
  const sameTiming = sameSchedule && before.startsOn === startsOn;
  if (!sameTiming && startsOn < today) return refuse('date', 'Choose today or a later date.');

  // Days that were dropped before it carried over must not turn up as overdue. The next due date
  // keeps the weeks that count.
  if (sameTiming && carryOver && !before.carryOver) {
    startsOn = nextDue(before, today) ?? startsOn;
  }

  // Someone who changes only the name, for example, must not start the turns again.
  const current = before && fromNextTurn(before, today);
  const sameTurns =
    sameTiming && current?.turns === turns && String(current.personIds) === String(personIds);
  const turnsFrom = sameTurns
    ? current.turnsFrom
    : (nextDue({ schedule, startsOn }, today) ?? startsOn);
  return {
    name: named.name,
    personIds,
    turns: personIds.length > 1 ? turns : null,
    turnsFrom,
    partOfDay: part,
    schedule,
    carryOver,
    startsOn,
  };
}
