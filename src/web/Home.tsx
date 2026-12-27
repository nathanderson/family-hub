import { useLayoutEffect, useRef, useState } from 'react';
import type { Settings } from '../shared/api.ts';
import { columns, EventList, NoCalendars, Quiet } from './Events.tsx';
import { viewWeather } from './freshness.ts';
import styles from './Home.module.css';
import { clockTime, dateText, localDate } from './local-time.ts';
import { eventsLeft, isCovered, outOfDate } from './schedule.ts';
import { connectionNotice, Screen, type ScreenProps } from './Screen.tsx';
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

/** How many of a number of rows fit, leaving room for a button when that is not all of them. */
export function rowsThatFit(
  count: number,
  { space, row, button, gap }: { space: number; row: number; button: number; gap: number },
): number {
  if (count * (row + gap) - gap <= space) return count;
  return Math.max(1, Math.floor((space - button) / (row + gap)));
}

/** Measures the list, because Android's font size setting changes how tall its rows are. */
function useRowsThatFit(count: number) {
  const list = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [visible, setVisible] = useState(count);
  useLayoutEffect(() => {
    const update = () => {
      const row = list.current!.querySelector('li');
      if (!row) return;
      setVisible(
        rowsThatFit(count, {
          space: list.current!.clientHeight,
          row: row.offsetHeight,
          button: button.current!.offsetHeight,
          gap: parseFloat(getComputedStyle(row.parentElement!).rowGap) || 0,
        }),
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(list.current!);
    observer.observe(button.current!);
    return () => observer.disconnect();
  }, [count]);
  return { list, button, visible: Math.min(visible, count) };
}

function Today({ state, now, onOpen }: Pick<ScreenProps, 'state' | 'now' | 'onOpen'>) {
  const { settings, calendars, events, people } = state;
  const left = eventsLeft(now, events, settings.timeZone);
  const { list, button, visible } = useRowsThatFit(left.length);
  const hidden = left.length - visible;
  const today = localDate(now, settings.timeZone);
  const covered = isCovered(today, calendars, settings.timeZone);
  return (
    <section className={styles.today} aria-labelledby="today">
      <h2 id="today">Today</h2>
      <div ref={list} className={`${styles.events} ${columns}`}>
        {left.length > 0 ? (
          <EventList
            events={left.slice(0, visible)}
            calendars={calendars}
            people={people}
            settings={settings}
          />
        ) : calendars.length === 0 ? (
          <NoCalendars />
        ) : (
          <Quiet title={covered ? 'Nothing else today' : 'No events to show'} />
        )}
        {/* Always present, so that its height is known before it is needed. */}
        <button
          ref={button}
          type="button"
          className={styles.more}
          hidden={hidden === 0}
          onClick={() => onOpen({ name: 'day', date: today })}
        >
          {hidden} more today
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <path d="M15 8L27 20L15 32" />
          </svg>
        </button>
      </div>
    </section>
  );
}

export function Home({ state, lastUpdate, now, onOpen }: ScreenProps) {
  const { settings, weather, calendars } = state;
  const view = viewWeather(weather, now, settings.timeZone);
  const old = outOfDate(calendars, now);
  // One at a time, and losing the hub explains the rest.
  let notice = connectionNotice(lastUpdate, now, settings);
  if (!notice && old.length > 0) {
    const unavailable = old.every(({ since }) => since === null);
    notice = { icon: 'calendar', text: `Calendar ${unavailable ? 'unavailable' : 'out of date'}` };
  }
  return (
    <Screen name="home" onOpen={onOpen} notice={notice}>
      <div className={styles.home}>
        <Clock now={now} settings={settings} />
        <Weather view={view} settings={settings} />
        <Today state={state} now={now} onOpen={onOpen} />
      </div>
    </Screen>
  );
}
