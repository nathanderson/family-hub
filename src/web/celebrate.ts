/** When the display celebrates, and how. Showing it is up to `Celebration.tsx`. */
import { FINALE, MORE, USUAL, type Burst } from './confetti.ts';

export type Performance = 'spin' | 'highFive' | 'zoomies' | 'jumps';

/** How long one round of each takes, and how many there are. */
export const PERFORMANCES: Record<Performance, { roundMs: number; rounds: number }> = {
  spin: { roundMs: 1_440, rounds: 2 },
  highFive: { roundMs: 1_800, rounds: 2 },
  zoomies: { roundMs: 1_800, rounds: 2 },
  jumps: { roundMs: 1_800, rounds: 3 },
};
export const USUAL_ONES: Performance[] = ['spin', 'highFive', 'zoomies'];
export const FINAL_ONE: Performance = 'jumps';

const STILL_MS = 3_000;

export interface Celebrating {
  /** Null once the dog has left and only confetti still falls. */
  performance: Performance | null;
  /** A new one each time a performance starts, even the same one. */
  number: number;
  performanceEnds: number;
  /** Null when the device asks for less motion. */
  burst: Burst | null;
  ends: number;
}

interface Occasion {
  now: number;
  /** Nothing is left to do after this task. */
  isLast: boolean;
  /** The device asks for less motion. */
  isCalm: boolean;
  /** What the dog did the last time, which it does not repeat. */
  before: Performance | null;
  random?: () => number;
}

export function choose(before: Performance | null, random: () => number): Performance {
  const others = USUAL_ONES.filter((performance) => performance !== before);
  return others[Math.floor(random() * others.length)]!;
}

/** What to show once a task is done, given what is still going on. */
export function celebrated(
  current: Celebrating | null,
  { now, isLast, isCalm, before, random = Math.random }: Occasion,
): Celebrating {
  // A copy, because a burst is let go each time there is a new one.
  const burst = (kind: Burst) => (isCalm ? null : { ...kind });
  if (current?.performance && !isLast) {
    return {
      ...current,
      burst: burst(MORE),
      ends: Math.max(current.ends, isCalm ? 0 : now + MORE.lastsMs),
    };
  }
  const performance = isLast ? FINAL_ONE : choose(before, random);
  const { roundMs, rounds } = PERFORMANCES[performance];
  const performanceEnds = now + (isCalm ? STILL_MS : roundMs * rounds);
  const confetti = isLast ? FINALE : USUAL;
  return {
    performance,
    number: (current?.number ?? 0) + 1,
    performanceEnds,
    burst: burst(confetti),
    ends: isCalm ? performanceEnds : Math.max(performanceEnds, now + confetti.lastsMs),
  };
}

/** What is left of it after some time. */
export function remaining(current: Celebrating | null, now: number): Celebrating | null {
  if (!current || now >= current.ends) return null;
  if (current.performance && now >= current.performanceEnds) return { ...current, performance: null };
  return current;
}
