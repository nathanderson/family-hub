import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { celebrated, remaining, type Celebrating, type Performance } from './celebrate.ts';
import styles from './Celebration.module.css';
import { Confetti } from './Confetti.tsx';
import { Dog, loadDog } from './Dog.tsx';

const wantsCalm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** Keeps what the display is celebrating, until its time is over. */
export function useCelebration() {
  const [celebration, setCelebration] = useState<Celebrating | null>(null);
  const before = useRef<Performance | null>(null);
  const current = useRef<Celebrating | null>(null);
  const show = useCallback((next: Celebrating | null) => {
    current.current = next;
    setCelebration(next);
  }, []);
  useEffect(() => {
    if (!celebration) return;
    const { performance, performanceEnds, ends } = celebration;
    const next = performance ? Math.min(performanceEnds, ends) : ends;
    // Not the time when it fires, which can be a little early or follow a correction to the clock.
    const timer = setTimeout(() => show(remaining(current.current, next)), next - Date.now());
    return () => clearTimeout(timer);
  }, [celebration, show]);
  useEffect(loadDog, []);
  const celebrate = useCallback(
    (isLast: boolean) => {
      const occasion = { now: Date.now(), isLast, isCalm: wantsCalm(), before: before.current };
      const next = celebrated(current.current, occasion);
      before.current = next.performance;
      show(next);
    },
    [show],
  );
  const stop = useCallback(() => show(null), [show]);
  return { celebration, celebrate, stop };
}

/** An error in a celebration ends it, and leaves the rest of the display alone. */
class Quietly extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** The dog and the confetti, over whatever screen is open. Touches go through it. */
export function Celebration({ celebration }: { celebration: Celebrating | null }) {
  if (!celebration) return null;
  const { performance, number, burst } = celebration;
  return (
    <Quietly>
      <div className={styles.celebration} data-testid="celebration" aria-hidden="true">
        {performance && (
          <div key={number} className={styles.dog} data-performance={performance}>
            <Dog performance={performance} isStill={!burst} />
          </div>
        )}
        {burst && <Confetti burst={burst} />}
      </div>
    </Quietly>
  );
}
