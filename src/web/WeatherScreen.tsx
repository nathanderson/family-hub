import type { Settings } from '../shared/api.ts';
import { comingHours, viewWeather, type WeatherView } from './freshness.ts';
import { hourText, timeText, weekdayOf } from './local-time.ts';
import { connectionNotice, Screen, type ScreenProps } from './Screen.tsx';
import { degrees, MISSING, percent, WeatherNow, WeatherUnavailable, WORDS } from './Weather.tsx';
import { WeatherIcon } from './WeatherIcon.tsx';
import styles from './WeatherScreen.module.css';

function Today({ view, settings }: { view: WeatherView; settings: Settings }) {
  const { current, today } = view;
  const { timeZone, clockFormat, temperatureUnit } = settings;
  const time = (value: string | null) =>
    value === null ? MISSING : timeText(Date.parse(value), timeZone, clockFormat);
  const speed = temperatureUnit === 'fahrenheit' ? 'mph' : 'km/h';
  const figures = [
    ['High', degrees(today.high)],
    ['Low', degrees(today.low)],
    ['Rain or snow', percent(today.precipitationChance)],
    ['Humidity', percent(current.humidity)],
    ['Wind', current.wind === null ? MISSING : `${Math.round(current.wind)} ${speed}`],
    ['UV index', today.uvIndex === null ? MISSING : Math.round(today.uvIndex)],
    ['Sunrise', time(today.sunrise)],
    ['Sunset', time(today.sunset)],
  ];
  return (
    <dl className={styles.figures} aria-label="Today’s weather">
      {figures.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Details({ view, now, settings }: { view: WeatherView; now: number; settings: Settings }) {
  const { timeZone, clockFormat } = settings;
  const { feelsLike } = view.current;
  const hours = comingHours(view.hours, now);
  const days = view.days.filter(({ date }) => date > view.today.date).slice(0, 3);
  return (
    <>
      <WeatherNow
        view={view}
        settings={settings}
        detail={`Feels like ${feelsLike === null ? MISSING : degrees(feelsLike)}`}
      />
      <Today view={view} settings={settings} />
      {hours.length > 0 && (
        <section className={styles.section} aria-labelledby="hours">
          <h2 id="hours">Next 12 hours</h2>
          <ul className={styles.hours}>
            {hours.map(({ time, condition, isDay, temperature, precipitationChance }) => (
              <li key={time}>
                <span className={styles.muted}>
                  {hourText(Date.parse(time), timeZone, clockFormat)}
                </span>
                <WeatherIcon
                  condition={condition}
                  isDay={isDay}
                  size="icon-day"
                  label={WORDS[condition] || 'Unknown'}
                />
                <span className={styles.temperature}>{degrees(temperature)}</span>
                <span className={styles.rain}>{percent(precipitationChance)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {days.length > 0 && (
        <section className={styles.section} aria-labelledby="days">
          <h2 id="days">Next 3 days</h2>
          <ul className={styles.days}>
            {days.map(({ date, condition, high, low, precipitationChance }) => (
              <li key={date}>
                <WeatherIcon condition={condition} size="icon-day" />
                <span className={styles.day}>
                  <span className={styles.temperature}>{weekdayOf(date)}</span>
                  <span className={styles.muted}>{WORDS[condition]}</span>
                </span>
                <span className={styles.rain}>{percent(precipitationChance)}</span>
                <span className={styles.temperature}>{degrees(high)}</span>
                <span className={`${styles.temperature} ${styles.low}`}>{degrees(low)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** More about the weather than fits on Home, which it is opened from. */
export function WeatherScreen({ state, lastUpdate, now, onOpen }: ScreenProps) {
  const { settings } = state;
  const view = viewWeather(state.weather, now, settings.timeZone);
  return (
    <Screen
      name="weather"
      onOpen={onOpen}
      onClose={() => onOpen({ name: 'home' })}
      notice={connectionNotice(lastUpdate, now, settings)}
    >
      <div className={styles.screen}>
        <h1>Weather</h1>
        {view ? <Details view={view} now={now} settings={settings} /> : <WeatherUnavailable />}
      </div>
    </Screen>
  );
}
