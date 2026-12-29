import type { CSSProperties } from 'react';
import { PERFORMANCES, type Performance } from './celebrate.ts';
import styles from './Dog.module.css';
import highFive from './dog/high-five.webp';
import jumps from './dog/jumps.webp';
import spin from './dog/spin.webp';
import zoomies from './dog/zoomies.webp';

/** Each is 12 square frames side by side, starting with the dog sitting. */
const strips: Record<Performance, string> = { spin, highFive, zoomies, jumps };

let loaded: HTMLImageElement[] | undefined;

/** Gets the pictures ahead of time, so that the first celebration starts at once. */
export function loadDog() {
  loaded ??= Object.values(strips).map((source) => {
    const image = new Image();
    image.src = source;
    return image;
  });
}

interface Props {
  performance: Performance;
  /** Only sits there, for those who want less motion. */
  isStill: boolean;
}

/** The family's dog. It starts at the first frame each time, which an animated GIF would not. */
export function Dog({ performance, isStill }: Props) {
  const { roundMs, rounds } = PERFORMANCES[performance];
  return (
    <div
      className={`${styles.dog} ${isStill ? styles.still : styles[performance]}`}
      style={{ '--round': `${roundMs}ms`, '--all': `${roundMs * rounds}ms` } as CSSProperties}
    >
      <div className={styles.frame}>
        <img src={strips[performance]} alt="" className={styles.strip} />
      </div>
    </div>
  );
}
