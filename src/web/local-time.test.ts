import { expect, test } from 'vitest';
import { clockTime, dateText, localDate, shortDate, timeText, weekdayOf } from './local-time.ts';

const NY = 'America/New_York';
const at = (iso: string) => Date.parse(iso);

test('uses the given time zone, not the device’s', () => {
  // The test run itself is set to Tokyo.
  expect(new Date(at('2026-12-25T15:42:00Z')).getHours()).toBe(0);
  expect(timeText(at('2026-12-25T15:42:00Z'), NY, '12h')).toBe('10:42 AM');
  expect(dateText(at('2026-12-25T15:42:00Z'), NY)).toBe('Friday, December 25');
});

test('formats midnight and noon in both clock formats', () => {
  expect(clockTime(at('2026-12-25T05:05:00Z'), NY, '12h')).toEqual({ time: '12:05', period: 'AM' });
  expect(clockTime(at('2026-12-25T05:05:00Z'), NY, '24h').time).toBe('00:05');
  expect(timeText(at('2026-12-25T17:00:00Z'), NY, '12h')).toBe('12:00 PM');
  expect(timeText(at('2026-12-26T01:15:00Z'), NY, '24h')).toBe('20:15');
});

test('changes date at local midnight', () => {
  expect(dateText(at('2026-12-26T04:59:59Z'), NY)).toBe('Friday, December 25');
  expect(dateText(at('2026-12-26T05:00:00Z'), NY)).toBe('Saturday, December 26');
  expect(localDate(at('2026-12-26T04:59:59Z'), NY)).toBe('2026-12-25');
});

test('follows daylight saving changes', () => {
  expect(timeText(at('2027-03-14T06:59:00Z'), NY, '12h')).toBe('1:59 AM');
  expect(timeText(at('2027-03-14T07:00:00Z'), NY, '12h')).toBe('3:00 AM');
  expect(timeText(at('2026-11-01T05:59:00Z'), NY, '12h')).toBe('1:59 AM');
  expect(timeText(at('2026-11-01T06:00:00Z'), NY, '12h')).toBe('1:00 AM');
});

test('names the weekday of a calendar date', () => {
  expect(weekdayOf('2026-12-26')).toBe('Saturday');
  expect(weekdayOf('2026-12-26', 'short')).toBe('Sat');
  expect(shortDate('2027-01-04')).toBe('Jan 4');
});
