import type { Condition, DayForecast, Settings } from '../shared/api.ts';
import type { WeatherView } from './freshness.ts';
import { timeText, weekdayOf } from './local-time.ts';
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

function Day({ day }: { day: DayForecast }) {
  return (
    <li className={styles.day}>
      <span className={styles.weekday}>{weekdayOf(day.date)}</span>
      <WeatherIcon
        condition={day.condition}
        size="icon-md"
        label={WORDS[day.condition] || 'Unknown'}
      />
      <span className={styles.high}>{degrees(day.high)}</span>
      <span className={styles.low}>{degrees(day.low)}</span>
    </li>
  );
}

export function Weather({ view, settings }: { view: WeatherView; settings: Settings }) {
  const { current, today, next, oldSince } = view;
  const { locationName, timeZone, clockFormat } = settings;
  const chance = today.precipitationChance;
  return (
    <>
      <section className={styles.current} aria-label="Weather now">
        <WeatherIcon condition={current.condition} isDay={current.isDay} size="icon-lg" />
        <div className={styles.details}>
          <div className={styles.place}>
            <span className={styles.location}>{locationName}</span>
            {oldSince !== null && (
              <span className={styles.updated}>
                Updated {timeText(oldSince, timeZone, clockFormat)}
              </span>
            )}
          </div>
          <div className={styles.temperature} data-testid="temperature">
            {degrees(current.temperature)}
          </div>
          <h2 className={styles.condition}>{WORDS[current.condition]}</h2>
        </div>
      </section>
      <dl className={styles.outlook} aria-label="Today">
        <Figure label="High" value={degrees(today.high)} />
        <Figure label="Low" value={degrees(today.low)} />
        <Figure label="Rain or snow" value={chance === null ? '–' : `${Math.round(chance)}%`} rain />
      </dl>
      <ul className={styles.forecast} aria-label="Next four days">
        {next.map((day) => (
          <Day key={day.date} day={day} />
        ))}
      </ul>
    </>
  );
}
