import { expect, test } from 'vitest';
import { FINALE, isGone, letGo, MORE, MOST_PIECES, placeOf, USUAL, withMore } from './confetti.ts';

const NOW = 10_000;
const size = { width: 1080, height: 1920 };

test('lets go of more for the finale, and never has more than the limit', () => {
  expect(letGo(FINALE, NOW).length).toBeGreaterThan(letGo(USUAL, NOW).length);
  let falling = letGo(USUAL, NOW);
  for (let i = 1; i <= 10; i++) {
    const more = letGo(MORE, NOW + i);
    falling = withMore(falling, more);
    expect(falling.length).toBeLessThanOrEqual(MOST_PIECES);
    expect(falling.slice(-more.length)).toEqual(more);
  }
  expect(falling).toHaveLength(MOST_PIECES);
});

test('is gone in time, without a jump when it fades', () => {
  for (const [burst, limit] of [[USUAL, 4_000], [MORE, 4_000], [FINALE, 6_000]] as const) {
    for (const piece of letGo(burst, NOW)) {
      expect(isGone(piece, NOW)).toBe(false);
      expect(isGone(piece, NOW + limit)).toBe(true);
      expect(placeOf(piece, piece.end - 1_000, size).opacity).toBe(1);
      expect(placeOf(piece, piece.end - 1, size).opacity).toBeLessThan(0.01);
    }
  }
});

test('starts out of sight above the screen, over its whole width, and only falls', () => {
  const pieces = letGo(FINALE, NOW);
  const xs = pieces.map((piece) => placeOf(piece, piece.start, size).x);
  expect(Math.min(...xs)).toBeLessThan(100);
  expect(Math.max(...xs)).toBeGreaterThan(980);
  for (const piece of pieces) {
    expect(placeOf(piece, piece.start, size).y).toBeLessThanOrEqual(-piece.height);
    let last = -Infinity;
    for (let time = piece.start; time < piece.end; time += 100) {
      const { y } = placeOf(piece, time, size);
      expect(y).toBeGreaterThan(last);
      last = y;
    }
  }
});

test('is in the same place after one long frame as after many short ones', () => {
  const [piece] = letGo(USUAL, NOW, () => 0.5);
  let short;
  for (let time = NOW; time <= NOW + 2_000; time += 20) short = placeOf(piece!, time, size);
  expect(placeOf(piece!, NOW + 2_000, size)).toEqual(short);
  expect(placeOf(piece!, NOW + 60_000, size).opacity).toBe(0);
});
