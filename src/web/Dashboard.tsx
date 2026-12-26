import type { HubState, Settings } from '../shared/api.ts';
import styles from './Dashboard.module.css';
import { isNotUpdating, viewWeather } from './freshness.ts';
import { clockTime, dateText, timeText } from './local-time.ts';
import { Message } from './Message.tsx';
import { Weather } from './Weather.tsx';

function Clock({ now, settings }: { now: number; settings: Settings }) {
  const { time, period } = clockTime(now, settings.timeZone, settings.clockFormat);
  return (
    <header className={styles.header}>
      <div className={styles.clock}>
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
