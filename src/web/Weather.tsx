import type { Condition, DayForecast, Settings } from '../shared/api.ts';
import type { WeatherView } from './freshness.ts';
import { timeText } from './local-time.ts';
import styles from './Weather.module.css';
import { WeatherIcon } from './WeatherIcon.tsx';

const WORDS: Record<Condition, string> = {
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

const degrees = (temperature: number) => `${Math.round(temperature)}°`;

function Figure({ label, value, rain }: { label: string; value: string; rain?: boolean }) {
  return (
    <div className={styles.figure}>
      <dt>{label}</dt>
      <dd className={rain ? styles.rain : undefined}>{value}</dd>
    </div>
  );
}

/** The weather now and today's outlook, or a message when there is nothing worth showing. */
export function Weather({ view, settings }: { view: WeatherView | null; settings: Settings }) {
  if (!view) {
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
  const { current, today, oldSince } = view;
  const { locationName, timeZone, clockFormat } = settings;
  const chance = today.precipitationChance;
  return (
    <div className={styles.weather}>
      <section className={styles.current} aria-label="Weather now">
        <WeatherIcon condition={current.condition} isDay={current.isDay} size="icon-weather" />
        <div className={styles.temperature} data-testid="temperature">
          {degrees(current.temperature)}
        </div>
        <div className={styles.details}>
          <p>{locationName}</p>
          <h2>{WORDS[current.condition]}</h2>
          {oldSince !== null && <p>Updated {timeText(oldSince, timeZone, clockFormat)}</p>}
        </div>
      </section>
      <dl className={styles.outlook} aria-label="Today’s weather">
        <Figure label="High" value={degrees(today.high)} />
        <Figure label="Low" value={degrees(today.low)} />
        <Figure label="Rain or snow" value={chance === null ? '–' : `${Math.round(chance)}%`} rain />
      </dl>
    </div>
  );
}

/** A day's forecast, beside or below its heading. */
export function DayWeather({ day, near = false }: { day: DayForecast; near?: boolean }) {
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
