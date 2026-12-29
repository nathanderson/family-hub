import type { ReactNode } from 'react';
import type { Condition, DayForecast, Settings } from '../shared/api.ts';
import type { WeatherView } from './freshness.ts';
import { timeText } from './local-time.ts';
import styles from './Weather.module.css';
import { WeatherIcon } from './WeatherIcon.tsx';

export const WORDS: Record<Condition, string> = {
  clear: 'Clear',
  partly: 'Partly cloudy',
  cloudy: 'Cloudy',
  fog: 'Fog',
  rain: 'Rain',
  sleet: 'Freezing rain',
  snow: 'Snow',
  storm: 'Thunderstorm',
  unknown: '',
};

/** What stands in for a number that the source did not give. */
export const MISSING = '–';
export const degrees = (temperature: number) => `${Math.round(temperature)}°`;
export const percent = (value: number | null) =>
  value === null ? MISSING : `${Math.round(value)}%`;

function Figure({ label, value, rain }: { label: string; value: string; rain?: boolean }) {
  return (
    <div className={styles.figure}>
      <dt>{label}</dt>
      <dd className={rain ? styles.rain : undefined}>{value}</dd>
    </div>
  );
}

export function WeatherUnavailable() {
  return (
    <section className={styles.current} role="status">
      <WeatherIcon condition="unknown" size="icon-weather" />
      <div className={styles.details}>
        <h2>Weather unavailable</h2>
        <p>It will appear here when it’s back.</p>
      </div>
    </section>
  );
}

interface NowProps {
  view: WeatherView;
  settings: Settings;
  /** Another line below the condition. */
  detail?: string;
  /** Beside all of it. */
  children?: ReactNode;
}

export function WeatherNow({ view, settings, detail, children }: NowProps) {
  const { current, oldSince } = view;
  const { locationName, timeZone, clockFormat } = settings;
  return (
    <section className={styles.current} aria-label="Weather now">
      <WeatherIcon condition={current.condition} isDay={current.isDay} size="icon-weather" />
      <div className={styles.temperature} data-testid="temperature">
        {degrees(current.temperature)}
      </div>
      <div className={styles.details}>
        <p>{locationName}</p>
        <h2>{WORDS[current.condition]}</h2>
        {detail && <p>{detail}</p>}
        {oldSince !== null && <p>Updated {timeText(oldSince, timeZone, clockFormat)}</p>}
      </div>
      {children}
    </section>
  );
}

interface Props {
  view: WeatherView | null;
  settings: Settings;
  onOpen: () => void;
}

/** The weather now and today's outlook, or a message when there is nothing worth showing. */
export function Weather({ view, settings, onOpen }: Props) {
  if (!view) return <WeatherUnavailable />;
  const { today } = view;
  return (
    <div className={styles.weather}>
      <WeatherNow view={view} settings={settings}>
        <svg viewBox="0 0 40 40" aria-hidden="true" className={styles.arrow}>
          <path d="M15 8L27 20L15 32" />
        </svg>
      </WeatherNow>
      <dl className={styles.outlook} aria-label="Today’s weather">
        <Figure label="High" value={degrees(today.high)} />
        <Figure label="Low" value={degrees(today.low)} />
        <Figure label="Rain or snow" value={percent(today.precipitationChance)} rain />
      </dl>
      <button type="button" className={styles.open} aria-label="More about the weather" onClick={onOpen} />
    </div>
  );
}

/** A day's forecast, beside or below its heading. */
export function DayWeather({
  day,
  near = false,
}: {
  day: Pick<DayForecast, 'condition' | 'high' | 'low'>;
  near?: boolean;
}) {
  return (
    <div className={near ? styles.dayNear : styles.day}>
      <WeatherIcon
        condition={day.condition}
        size={near ? 'icon-sm' : 'icon-day'}
        label={WORDS[day.condition] || 'Unknown'}
      />
      <span>{degrees(day.high)}</span>
      <span className={styles.low}>{degrees(day.low)}</span>
    </div>
  );
}
