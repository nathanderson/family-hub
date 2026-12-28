import { useLayoutEffect, useRef, useState } from 'react';
import type { Settings } from '../shared/api.ts';
import { addDays, daysFrom } from '../shared/days.ts';
import { columns, EventList, NoCalendars } from './Events.tsx';
import { dinnerOn, DinnerRow } from './Dinner.tsx';
import { viewWeather } from './freshness.ts';
import { localDate, shortDate, timeText, weekdayOf } from './local-time.ts';
import { PeopleLegend } from './People.tsx';
import {
  eventsOf,
  eventsOn,
  isCovered,
  mostUseful,
  outOfDate,
  type DayEvent,
  type OutOfDate,
} from './schedule.ts';
import { connectionNotice, Screen, type WeekProps } from './Screen.tsx';
import { DayWeather } from './Weather.tsx';
import { fitWeek, type WeekSizes } from './week-fit.ts';
import styles from './WeekScreen.module.css';

/** When a calendar was last updated, with the day unless that was today. */
function sinceText(since: number, today: string, { timeZone, clockFormat }: Settings): string {
  const time = `at ${timeText(since, timeZone, clockFormat)}`;
  const date = localDate(since, timeZone);
  if (date === today) return time;
  // A weekday is only clear within the last week.
  return `on ${date > addDays(today, -7) ? weekdayOf(date) : shortDate(date)} ${time}`;
}

function Problems({ old, today, settings }: { old: OutOfDate[]; today: string; settings: Settings }) {
  return (
    <div className={styles.problems} role="status">
      {old.map(({ name, since }, i) => (
        <p key={i}>
          {since === null
            ? `${name} is unavailable.`
            : `${name} was last updated ${sinceText(since, today, settings)}.`}
        </p>
      ))}
    </div>
  );
}

const SAMPLE_CALENDAR = [{ name: '\u00a0', lastUpdated: null }];
const SAMPLE_EVENT: DayEvent = {
  event: {
    id: '',
    calendar: 0,
    title: '\u00a0',
    place: null,
    allDay: true,
    start: '',
    end: '',
    people: [],
  },
  start: null,
  end: null,
};

/** One day, one event of each size and one dinner, out of sight, to find out how tall they are. */
function useSizes(settings: Settings) {
  const week = useRef<HTMLDivElement>(null);
  const sample = useRef<HTMLDivElement>(null);
  const [sizes, setSizes] = useState<WeekSizes | null>(null);
  useLayoutEffect(() => {
    const update = () => {
      const [day, detailed, line, dinner] = [...sample.current!.children] as HTMLElement[];
      const heading = (day!.firstElementChild as HTMLElement).offsetHeight;
      setSizes({
        space: week.current!.clientHeight,
        padding: day!.offsetHeight - heading,
        heading,
        detailed: detailed!.offsetHeight,
        line: line!.offsetHeight,
        dinner: dinner!.offsetHeight,
      });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(week.current!);
    observer.observe(sample.current!);
    return () => observer.disconnect();
  }, []);
  const list = { events: [SAMPLE_EVENT], calendars: SAMPLE_CALENDAR, people: [], settings };
  const samples = (
    <div ref={sample} className={`${styles.samples} ${columns}`} aria-hidden="true">
      <div className={styles.sampleDay}>
        <div className={styles.heading}>
          <span className={styles.name}>{'\u00a0'}</span>
          <DayWeather
            near
            day={{ date: '', condition: 'unknown', high: 0, low: 0, precipitationChance: null }}
          />
        </div>
      </div>
      <EventList {...list} size="near" />
      <EventList {...list} size="line" />
      <DinnerRow name={'\u00a0'} />
    </div>
  );
  return { week, sizes, samples };
}

export function WeekScreen({ state, lastUpdate, now, onOpen, person, onPerson }: WeekProps) {
  const { settings, weather, calendars, people } = state;
  const events = person ? eventsOf(person, state.events) : state.events;
  const { timeZone } = settings;
  const today = localDate(now, timeZone);
  const view = viewWeather(weather, now, timeZone);
  const old = outOfDate(calendars, now);
  const days = daysFrom(today).map((date) => {
    const all = eventsOn(date, events, timeZone);
    const dinner = dinnerOn(date, state.dinners);
    const isEmpty = isCovered(date, calendars, timeZone);
    const quiet = () => {
      if (all.length > 0 || calendars.length === 0) return null;
      if (!isEmpty) return 'No events to show';
      if (person) return `Nothing for ${person.name}`;
      // A dinner already says that something is planned.
      return dinner ? null : 'Nothing planned';
    };
    return { date, events: all, dinner, quiet: quiet() };
  });
  const { week, sizes, samples } = useSizes(settings);
  // Above a dinner, a note takes the room of an event. Otherwise the day's name is taller.
  const counts = days.map((day) => day.events.length || (day.quiet && day.dinner ? 1 : 0));
  const dinners = days.map((day) => day.dinner !== undefined);
  const fit = sizes ? fitWeek(counts, dinners, sizes) : null;
  return (
    <Screen
      name="week"
      onOpen={onOpen}
      notice={connectionNotice(lastUpdate, now, settings)}
      legend={
        people.length > 0 && <PeopleLegend people={people} chosen={person} onChoose={onPerson} />
      }
    >
      <div className={styles.screen}>
        {old.length > 0 && <Problems old={old} today={today} settings={settings} />}
        {calendars.length === 0 && <NoCalendars />}
        <div ref={week} className={styles.week}>
          {days.map(({ date, events: all, dinner, quiet }, i) => {
            const forecast = view?.days.find((day) => day.date === date);
            const name = i === 0 ? 'Today' : weekdayOf(date, 'short');
            const fullName = `${i === 0 ? 'Today' : weekdayOf(date)}, ${shortDate(date)}`;
            const shown = mostUseful(all, fit?.[i]?.visible ?? all.length, now);
            return (
              <section key={date} className={styles.day} aria-label={fullName}>
                <div className={styles.heading}>
                  <h2 className={styles.name}>
                    {name} <span className={styles.date}>{Number(date.slice(-2))}</span>
                  </h2>
                  {forecast && <DayWeather day={forecast} near />}
                </div>
                <div className={styles.plans}>
                  {all.length > 0 && (
                    <EventList
                      events={shown}
                      hidden={all.length - shown.length}
                      calendars={calendars}
                      people={people}
                      settings={settings}
                      size={fit?.[i]?.detailed === false ? 'line' : 'near'}
                    />
                  )}
                  {quiet && (
                    <p className={`${styles.quiet} ${fit?.[i]?.detailed === false ? styles.line : ''}`}>
                      {quiet}
                    </p>
                  )}
                  {dinner && <DinnerRow name={dinner.name} />}
                </div>
                <button
                  type="button"
                  className={styles.open}
                  aria-label={`Open ${fullName}`}
                  onClick={() => onOpen({ name: 'day', date })}
                />
              </section>
            );
          })}
          {samples}
        </div>
      </div>
    </Screen>
  );
}
