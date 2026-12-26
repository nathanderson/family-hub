import { useLayoutEffect, useRef, useState } from 'react';
import type { HubState, Settings } from '../shared/api.ts';
import styles from './Dashboard.module.css';
import { isNotUpdating, viewWeather } from './freshness.ts';
import { clockTime, dateText, timeText } from './local-time.ts';
import { Message } from './Message.tsx';
import { Weather } from './Weather.tsx';

/**
 * How much to shrink the clock so that it fits, at most 1. Android can enlarge all text, and the
 * clock is the one line with no room to grow. Measuring a stand-in with four digits, rather than
 * the time itself, keeps the size the same all day.
 */
function useClockFit() {
  const space = useRef<HTMLDivElement>(null);
  const widest = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(1);
  useLayoutEffect(() => {
    const update = () => {
      const available = space.current!.clientWidth;
      const needed = widest.current!.offsetWidth;
      setFit(needed > available ? available / needed : 1);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(space.current!);
    observer.observe(widest.current!);
    return () => observer.disconnect();
  }, []);
  return { space, widest, fit };
}

function Clock({ now, settings }: { now: number; settings: Settings }) {
  const { time, period } = clockTime(now, settings.timeZone, settings.clockFormat);
  const { space, widest, fit } = useClockFit();
  return (
    <header className={styles.header}>
      <div ref={space} className={styles.clockSpace} aria-hidden="true">
        <div ref={widest} className={styles.clock}>
          <span className={styles.time}>00:00</span>
          {period && <span className={styles.period}>{period}</span>}
        </div>
      </div>
      <div className={styles.clock} style={{ zoom: fit }}>
        <time className={styles.time}>{time}</time>
        {period && <span className={styles.period}>{period}</span>}
      </div>
      <h1 className={styles.date}>{dateText(now, settings.timeZone)}</h1>
    </header>
  );
}

function Notice({ children }: { children: string }) {
  return (
    <div className={styles.notice} role="status">
      <svg viewBox="0 0 40 40" aria-hidden="true" className={styles.noticeIcon}>
        <path d="M5 16A22 22 0 0 1 35 16M11 23A13 13 0 0 1 29 23M7 35L33 7" />
        <circle cx="20" cy="31" r="1.5" />
      </svg>
      {children}
    </div>
  );
}

interface Props {
  state: HubState;
  /** When the hub last answered. */
  lastUpdate: number;
  now: number;
}

export function Dashboard({ state: { settings, weather }, lastUpdate, now }: Props) {
  const { timeZone, clockFormat } = settings;
  const view = viewWeather(weather, now, timeZone);
  return (
    <main className={styles.screen}>
      <Clock now={now} settings={settings} />
      {view ? (
        <Weather view={view} settings={settings} />
      ) : (
        <div className={styles.unavailable}>
          <Message icon="unknown" title="Weather unavailable">
            It will appear here when it’s back.
          </Message>
        </div>
      )}
      <footer className={styles.footer}>
        {isNotUpdating(lastUpdate, now) && (
          <Notice>{`Not updating since ${timeText(lastUpdate, timeZone, clockFormat)}`}</Notice>
        )}
        {view && <span className={styles.credit}>Weather data by Open-Meteo.com</span>}
      </footer>
    </main>
  );
}
