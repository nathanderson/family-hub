/** For trying out celebrations on the development server. The build leaves this page out. */
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Celebration, useCelebration } from './Celebration.tsx';
import styles from './celebration-page.module.css';
import './tokens.css';
import './base.css';

/** Frames in the last second, and the longest time between two of them. */
function useFrameRate() {
  const [rate, setRate] = useState({ frames: 0, longest: 0 });
  useEffect(() => {
    let request: number;
    let since = performance.now();
    let last = since;
    let frames = 0;
    let longest = 0;
    const count = (time: number) => {
      frames++;
      longest = Math.max(longest, time - last);
      last = time;
      if (time - since >= 1000) {
        setRate({ frames: Math.round((frames * 1000) / (time - since)), longest: Math.round(longest) });
        since = time;
        frames = longest = 0;
      }
      request = requestAnimationFrame(count);
    };
    request = requestAnimationFrame(count);
    return () => cancelAnimationFrame(request);
  }, []);
  return rate;
}

function CelebrationPage() {
  const { celebration, celebrate, stop } = useCelebration();
  const { frames, longest } = useFrameRate();
  return (
    <div className={styles.page}>
      <p>
        {frames} frames per second, longest wait {longest} ms
      </p>
      <button type="button" onClick={() => celebrate(false)}>
        Task done
      </button>
      <button type="button" onClick={() => celebrate(true)}>
        Last task done
      </button>
      <button type="button" onClick={stop}>
        Undo
      </button>
      <Celebration celebration={celebration} />
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<CelebrationPage />);
