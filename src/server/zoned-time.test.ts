import { expect, test } from 'vitest';
import { instantOf, wallTime } from './zoned-time.ts';

const NY = 'America/New_York';
const wall = (text: string) => Date.parse(`${text}Z`);
const instant = (text: string, zone: string) => new Date(instantOf(wall(text), zone)).toISOString();

test.each([
  ['2026-07-04T16:00', NY, '2026-07-04T20:00:00.000Z'],
  ['2026-12-25T16:00', NY, '2026-12-25T21:00:00.000Z'],
  ['2026-12-25T00:00', 'Asia/Kolkata', '2026-12-24T18:30:00.000Z'],
  // Either side of the clocks going forward, and a time they skip.
  ['2026-03-08T01:59', NY, '2026-03-08T06:59:00.000Z'],
  ['2026-03-08T03:00', NY, '2026-03-08T07:00:00.000Z'],
  ['2026-03-08T02:30', NY, '2026-03-08T07:30:00.000Z'],
  // Either side of the clocks going back, and a time they repeat.
  ['2026-11-01T00:30', NY, '2026-11-01T04:30:00.000Z'],
  ['2026-11-01T01:30', NY, '2026-11-01T05:30:00.000Z'],
  ['2026-11-01T02:30', NY, '2026-11-01T07:30:00.000Z'],
])('%s in %s is %s', (text, zone, expected) => {
  expect(instant(text, zone)).toBe(expected);
});

test('reads the wall clock at an instant, midnight included', () => {
  expect(wallTime(Date.parse('2026-12-26T05:00:00Z'), NY)).toBe(wall('2026-12-26T00:00'));
});
