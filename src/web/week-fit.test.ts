import { expect, test } from 'vitest';
import { fitWeek } from './week-fit.ts';

const sizes = { space: 1400, padding: 20, heading: 100, detailed: 90, line: 50, dinner: 40 };
const none = Array<boolean>(7).fill(false);
const every = Array<boolean>(7).fill(true);
const visible = (counts: number[], changes = {}) =>
  fitWeek(counts, none, { ...sizes, ...changes }).map((day) => day.visible);
const detailed = (counts: number[]) => fitWeek(counts, none, sizes).map((day) => day.detailed);

test('gives every event its details when there is room', () => {
  const counts = [3, 2, 0, 2, 1, 2, 1];
  expect(detailed(counts)).toEqual(Array(7).fill(true));
  expect(visible(counts)).toEqual(counts);
});

test('puts only the busiest day on one line when that is enough', () => {
  const counts = [3, 2, 5, 2, 0, 1, 1];
  expect(detailed(counts)).toEqual([true, true, false, true, true, true, true]);
  expect(visible(counts)).toEqual(counts);
});

test('changes more days until the week fits, before hiding any events', () => {
  const counts = [6, 3, 2, 3, 2, 3, 2];
  expect(detailed(counts)).toEqual([false, false, true, false, true, false, false]);
  expect(visible(counts)).toEqual(counts);
});

test('leaves a day alone when one line would save nothing', () => {
  expect(detailed([20, 1, 20, 1, 20, 0, 1])).toEqual([false, true, false, true, false, true, true]);
});

test('shortens the fullest days first, leaving a line for the count', () => {
  expect(visible([20, 3, 2, 3, 2, 3, 2])).toEqual([9, 3, 2, 3, 2, 3, 2]);
});

test('never hides a single event, because its line could show it', () => {
  for (let count = 0; count < 30; count++) {
    const counts = [count, 9, 4, 0, 7, 12, 1];
    visible(counts).forEach((shown, i) => {
      expect(counts[i]! - shown).not.toBe(1);
      expect(shown).toBeGreaterThanOrEqual(Math.min(counts[i]!, 1));
    });
  }
});

test('copes with a screen that is too small', () => {
  expect(visible([9, 9, 9, 9, 9, 9, 9], { space: 10 })).toEqual(Array(7).fill(1));
});

/** How much of the space the week takes, dinners included. */
const height = (counts: number[], dinners: boolean[]) =>
  fitWeek(counts, dinners, sizes).reduce((sum, { detailed, visible }, i) => {
    const rows = visible + (visible < counts[i]! ? 1 : 0);
    const plans = rows * (detailed ? sizes.detailed : sizes.line) + (dinners[i] ? sizes.dinner : 0);
    return sum + sizes.padding + Math.max(sizes.heading, plans);
  }, 0);

test('always leaves room for dinners, however full the week', () => {
  for (let count = 0; count < 30; count++) {
    const counts = [count, 9, 4, 0, 7, 12, 1];
    for (const dinners of [every, none, [true, false, true, false, false, true, true]]) {
      expect(height(counts, dinners)).toBeLessThanOrEqual(sizes.space);
    }
  }
});

test('gives up details for dinners before events', () => {
  const counts = [3, 2, 1, 2, 1, 2, 2];
  expect(fitWeek(counts, none, sizes).every((day) => day.detailed)).toBe(true);
  const fit = fitWeek(counts, every, sizes);
  expect(fit.some((day) => !day.detailed)).toBe(true);
  expect(fit.map((day) => day.visible)).toEqual(counts);
});

test('changes nothing for a dinner that fits beside the name of its day', () => {
  expect(fitWeek([1, 0, 1, 0, 1, 0, 1], every, sizes).every((day) => day.detailed)).toBe(true);
});
