import { useCallback, useEffect, useRef } from 'react';

export const IDLE_MS = 2 * 60_000;

/**
 * Calls back once nobody has touched or scrolled the display for 2 minutes. Returns a function
 * that says whether that is so now; a display that has not been touched since it loaded is idle.
 */
export function useIdle(onIdle: () => void): () => boolean {
  const idle = useRef(true);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const onActivity = () => {
      idle.current = false;
      clearTimeout(timer);
      timer = setTimeout(() => {
        idle.current = true;
        onIdle();
      }, IDLE_MS);
    };
    // Scrolling does not bubble, so it has to be caught on the way down. It also covers a list
    // that is still moving after the finger has left.
    const options = { capture: true, passive: true };
    const events = ['pointerdown', 'pointermove', 'keydown', 'scroll'];
    for (const event of events) document.addEventListener(event, onActivity, options);
    return () => {
      clearTimeout(timer);
      for (const event of events) document.removeEventListener(event, onActivity, options);
    };
  }, [onIdle]);
  return useCallback(() => idle.current, []);
}
