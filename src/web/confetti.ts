/** How confetti moves. Drawing it is up to `Confetti.tsx`. */

/** The most pieces there can be at once, however many tasks are done. */
export const MOST_PIECES = 300;

/** Some confetti let go at once. */
export interface Burst {
  pieces: number;
  /** When the last of it is gone. */
  lastsMs: number;
}
export const USUAL: Burst = { pieces: 150, lastsMs: 3_500 };
/** For another task while the confetti for the one before still falls. */
export const MORE: Burst = { pieces: 75, lastsMs: 3_500 };
export const FINALE: Burst = { pieces: 300, lastsMs: 5_000 };

const FADE_MS = 600;

export interface Piece {
  /** When it starts to fall, and when it is gone. */
  start: number;
  end: number;
  /** Where it starts across the width, from 0 to 1. */
  x: number;
  /** Heights of the window it falls in a second, once the air has slowed it down. */
  speed: number;
  /** Heights of the window it is thrown ahead at first. */
  thrown: number;
  /** Pixels to each side. */
  sway: number;
  /** Turns in a second: from side to side, around itself, and end over end. */
  swaying: number;
  turning: number;
  flipping: number;
  /** Where in all of these it starts, from 0 to 1. */
  phase: number;
  width: number;
  height: number;
  isRound: boolean;
  /** Which of the colors it has. */
  color: number;
}

export function letGo({ pieces, lastsMs }: Burst, now: number, random = Math.random): Piece[] {
  const between = (low: number, high: number) => low + (high - low) * random();
  return Array.from({ length: pieces }, () => ({
    // Early enough for the last ones to be seen for a while.
    start: now + between(0, lastsMs - 2_800),
    end: now + lastsMs,
    x: between(-0.03, 1.03),
    speed: between(0.18, 0.36),
    thrown: between(0.05, 0.4),
    sway: between(10, 46),
    swaying: between(0.3, 0.8),
    turning: between(-0.9, 0.9),
    flipping: between(0.6, 2),
    phase: random(),
    width: between(12, 20),
    height: between(18, 32),
    isRound: random() < 0.25,
    color: Math.floor(random() * 1_000),
  }));
}

/** Adds pieces to those still falling. Beyond the limit, the oldest make room. */
export const withMore = (falling: Piece[], more: Piece[]): Piece[] =>
  [...falling, ...more].slice(-MOST_PIECES);

export const isGone = (piece: Piece, now: number) => now >= piece.end;

/**
 * Where a piece is. It follows from the time alone, so a slow frame makes the fall less smooth and
 * not longer.
 */
export function placeOf(piece: Piece, now: number, size: { width: number; height: number }) {
  const seconds = Math.max(0, now - piece.start) / 1000;
  const turns = (each: number) => (piece.phase + each * seconds) * 2 * Math.PI;
  const fallen = piece.speed * seconds + piece.thrown * (1 - Math.exp(-3 * seconds));
  return {
    x: piece.x * size.width + piece.sway * Math.sin(turns(piece.swaying)),
    // From just above the top edge.
    y: fallen * size.height - piece.height,
    angle: turns(piece.turning),
    /** How much of its height shows as it flips, from -1 to 1. */
    flip: Math.cos(turns(piece.flipping)),
    opacity: Math.max(0, Math.min(1, (piece.end - now) / FADE_MS)),
  };
}
