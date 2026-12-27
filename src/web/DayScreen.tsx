import styles from './DayScreen.module.css';
import { DinnerControl, dinnerOn } from './Dinner.tsx';
import { columns, EventList, Quiet } from './Events.tsx';
import { viewWeather } from './freshness.ts';
import { localDate, shortDate, weekdayOf } from './local-time.ts';
import { eventsOn, isCovered } from './schedule.ts';
import { connectionNotice, Screen, type ScreenProps } from './Screen.tsx';
import { DayWeather } from './Weather.tsx';

/** Everything on one day of the week, with nothing cut off. */
export function DayScreen({ state, lastUpdate, now, onOpen, date }: ScreenProps & { date: string }) {
  const { settings, weather, calendars, events } = state;
  const { timeZone } = settings;
  const view = viewWeather(weather, now, timeZone);
  const forecast = view?.days.find((day) => day.date === date);
  const dayEvents = eventsOn(date, events, timeZone);
  return (
    <Screen
      name="week"
      onOpen={onOpen}
      notice={connectionNotice(lastUpdate, now, settings)}
    >
      <div className={styles.screen}>
        <button type="button" className={styles.back} onClick={() => onOpen({ name: 'week' })}>
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <path d="M25 8L13 20L25 32" />
          </svg>
          Back to Our Week
        </button>
        <header className={styles.heading}>
          <h2>{date === localDate(now, timeZone) ? 'Today' : weekdayOf(date)}</h2>
          <span className={styles.date}>{shortDate(date)}</span>
          {forecast && <DayWeather day={forecast} />}
        </header>
        <DinnerControl
          meal={dinnerOn(date, state.dinners)}
          onClick={() => onOpen({ name: 'dinner', date })}
        />
        <div className={`${styles.events} ${columns}`} data-testid="events">
          {dayEvents.length > 0 ? (
            <EventList events={dayEvents} calendars={calendars} settings={settings} size="whole" />
          ) : (
            <Quiet
              title={isCovered(date, calendars, timeZone) ? 'Nothing planned' : 'No events to show'}
            />
          )}
        </div>
      </div>
    </Screen>
  );
}
