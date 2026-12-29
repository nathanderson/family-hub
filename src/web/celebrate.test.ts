import { expect, test } from 'vitest';
import { celebrated, choose, remaining, USUAL_ONES } from './celebrate.ts';
import { FINALE, MORE, USUAL } from './confetti.ts';

const NOW = 10_000;
const task = { now: NOW, isLast: false, isCalm: false, before: null, random: () => 0 };
const last = { ...task, isLast: true };

test('gives a performance and confetti for a task, and the finale for the last one', () => {
  const usual = celebrated(null, task);
  expect(usual).toMatchObject({ performance: 'spin', burst: USUAL });
  expect(usual.ends - NOW).toBeLessThanOrEqual(4_000);
  const finale = celebrated(null, last);
  expect(finale).toMatchObject({ performance: 'jumps', burst: FINALE });
  expect(finale.ends - NOW).toBeLessThanOrEqual(6_000);
});

test('adds confetti for another task, and the dog carries on', () => {
  const first = celebrated(null, task);
  const second = celebrated(first, { ...task, now: NOW + 1_000, before: 'spin' });
  expect(second).toEqual({ ...first, burst: MORE, ends: NOW + 1_000 + MORE.lastsMs });
  // Each is let go once, so they have to differ.
  const third = celebrated(second, { ...task, now: NOW + 1_001, before: 'spin' });
  expect(third.burst).not.toBe(second.burst);
});

test('starts another performance once the dog has left, while confetti still falls', () => {
  const left = remaining(celebrated(null, task), NOW + 2_900)!;
  expect(left.performance).toBeNull();
  const next = celebrated(left, { ...task, now: NOW + 3_100, before: 'spin' });
  expect(next.performance).toBe('highFive');
  expect(next.number).not.toBe(left.number);
});

test('puts the finale in the place of a performance', () => {
  const first = celebrated(null, task);
  const finale = celebrated(first, { ...last, now: NOW + 1_000 });
  expect(finale).toMatchObject({ performance: 'jumps', burst: FINALE, performanceEnds: NOW + 6_400 });
  expect(finale.number).not.toBe(first.number);
});

test('ends in time, whatever the performance', () => {
  for (const value of [0, 0.4, 0.99]) {
    expect(celebrated(null, { ...task, random: () => value }).ends - NOW).toBeLessThanOrEqual(4_000);
  }
  for (const occasion of [task, last]) {
    const celebrating = celebrated(null, occasion);
    expect(remaining(celebrating, NOW + 100)).toBe(celebrating);
    expect(remaining(celebrating, celebrating.ends)).toBeNull();
  }
  expect(remaining(null, NOW)).toBeNull();
});

test('has no confetti when less motion is wanted, however many tasks are done', () => {
  const calm = celebrated(null, { ...task, isCalm: true });
  expect(calm).toMatchObject({ burst: null, ends: NOW + 3_000 });
  expect(celebrated(calm, { ...task, isCalm: true, now: NOW + 1_000 })).toEqual(calm);
  expect(celebrated(null, { ...last, isCalm: true })).toMatchObject({ burst: null, ends: NOW + 3_000 });
});

test('chooses any performance but the last one', () => {
  const all = (before: Parameters<typeof choose>[0]) =>
    new Set([0, 0.2, 0.4, 0.6, 0.8, 0.99].map((value) => choose(before, () => value)));
  expect(all(null)).toEqual(new Set(USUAL_ONES));
  expect(all('jumps')).toEqual(new Set(USUAL_ONES));
  for (const before of USUAL_ONES) {
    expect(all(before)).toEqual(new Set(USUAL_ONES.filter((other) => other !== before)));
  }
});
