import { checkName } from './names.ts';

/** Room for what teams and leagues call their calendars. */
export const LONGEST_CALENDAR_NAME = 40;

/** Tidies a calendar's name, or says what to correct. The hub and the phone page both use this. */
export const checkCalendarName = (input: unknown, others: readonly { name: string }[]) =>
  checkName(input, others, { thing: 'calendar', longest: LONGEST_CALENDAR_NAME });
