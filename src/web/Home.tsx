import { useLayoutEffect, useRef, useState } from 'react';
import type { ListedTask, Settings } from '../shared/api.ts';
import {
  TaskRow,
  tasksToday,
  hasDetail,
  MoreButton,
  Progress,
  SampleRows,
  useHomeOrder,
  type TasksProps,
} from './Tasks.tsx';
import { dinnerOn, DinnerRow } from './Dinner.tsx';
import { columns, EventList, NoCalendars, Quiet } from './Events.tsx';
import { viewWeather } from './freshness.ts';
import styles from './Home.module.css';
import { clockTime, dateText, localDate } from './local-time.ts';
import { eventsLeft, isCovered, outOfDate } from './schedule.ts';
import { connectionNotice, Screen } from './Screen.tsx';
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

interface Rows {
  heights: number[];
  gap: number;
}

const heightOf = ({ heights, gap }: Rows) =>
  heights.reduce((sum, height) => sum + height + gap, heights.length > 0 ? -gap : 0);

/** How many rows fit in a space, and at least one. */
function rowsThatFit({ heights, gap }: Rows, space: number): number {
  let count = heights.length;
  while (count > 1 && heightOf({ heights: heights.slice(0, count), gap }) > space) count--;
  return count;
}

/** Gives events and tasks half of the space each, and what one does not need to the other. */
export function shareSpace(space: number, events: Rows, tasks: Rows): [number, number] {
  const shown = rowsThatFit(events, Math.max(space / 2, space - heightOf(tasks)));
  const used = heightOf({ ...events, heights: events.heights.slice(0, shown) });
  return [shown, rowsThatFit(tasks, space - used)];
}

/** Measures the lists, because Android's font size setting changes how tall their rows are. */
function useSharedSpace(events: number, tasks: ListedTask[], hasDinner: boolean) {
  const lists = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState<[number, number]>([events, tasks.length]);
  const lines = tasks.map((task) => (hasDetail(task) ? 2 : 1)).join('');
  useLayoutEffect(() => {
    const update = () => {
      const all = lists.current!;
      const find = (name: string) => all.querySelector<HTMLElement>(`[data-list="${name}"]`);
      const gapOf = (list: Element | null | undefined) =>
        list ? parseFloat(getComputedStyle(list).rowGap) || 0 : 0;
      let space = all.clientHeight;
      for (const [i, section] of [...all.querySelectorAll('section')].entries()) {
        space -= section.offsetHeight - section.querySelector<HTMLElement>('[data-list]')!.offsetHeight;
        if (i > 0) space -= gapOf(all);
      }
      const row = find('events')!.querySelector('li');
      const eventRows = row
        ? { heights: Array<number>(events).fill(row.offsetHeight), gap: gapOf(row.parentElement) }
        : { heights: [find('events')!.offsetHeight], gap: 0 };
      const samples = all.querySelectorAll<HTMLElement>('[aria-hidden] > li');
      const taskRows = {
        heights: [...lines].map((count) => samples[Number(count) - 1]!.offsetHeight),
        gap: gapOf(find('tasks')),
      };
      setVisible(shareSpace(space, eventRows, taskRows));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(lists.current!);
    for (const title of lists.current!.querySelectorAll('h2')) observer.observe(title);
    return () => observer.disconnect();
    // A dinner takes some of the space, without changing the size of anything observed.
  }, [events, lines, hasDinner]);
  return { lists, events: Math.min(visible[0], events), tasks: Math.min(visible[1], tasks.length) };
}

type TodayProps = Pick<TasksProps, 'state' | 'now' | 'onOpen' | 'onToggle'>;

function Today({ state, now, onOpen, onToggle }: TodayProps) {
  const { settings, calendars, events, people } = state;
  const today = localDate(now, settings.timeZone);
  const left = eventsLeft(now, events, settings.timeZone);
  const covered = isCovered(today, calendars, settings.timeZone);
  const dinner = dinnerOn(today, state.dinners);
  const due = tasksToday(state, now);
  const { order, hold } = useHomeOrder(due ?? [], now);
  const visible = useSharedSpace(left.length, order, dinner !== undefined);
  const hiddenEvents = left.length - visible.events;
  const hiddenTasks = order.length - visible.tasks;
  return (
    <div ref={visible.lists} className={styles.lists}>
      <section className={styles.section} aria-labelledby="today">
        <header>
          <h2 id="today">Today</h2>
          {hiddenEvents > 0 && (
            <MoreButton
              count={hiddenEvents}
              of="events today"
              onClick={() => onOpen({ name: 'day', date: today })}
            />
          )}
        </header>
        <div className={columns} data-list="events">
          {left.length > 0 ? (
            <EventList
              events={left.slice(0, visible.events)}
              calendars={calendars}
              people={people}
              settings={settings}
            />
          ) : calendars.length === 0 ? (
            <NoCalendars manageUrl={state.manageUrl} />
          ) : (
            <Quiet title={covered ? 'Nothing else today' : 'No events to show'} />
          )}
        </div>
        {/* Outside the list, so that its space is not counted as room for events. */}
        {dinner && (
          <div className={columns}>
            <DinnerRow name={dinner.name} size="wall" />
          </div>
        )}
      </section>
      {state.tasks.exist && (
        <section className={styles.section} aria-labelledby="tasks">
          <header>
            <h2 id="tasks">Tasks</h2>
            {hiddenTasks > 0 ? (
              <MoreButton
                count={hiddenTasks}
                of="tasks today"
                onClick={() => onOpen({ name: 'tasks' })}
              />
            ) : (
              <Progress tasks={due} />
            )}
          </header>
          <ul className={styles.tasks} data-list="tasks">
            {order.slice(0, visible.tasks).map((task) => (
              <TaskRow
                key={`${task.id} ${task.dueOn}`}
                task={task}
                people={people}
                today={today}
                brief
                onToggle={(task) => {
                  hold();
                  onToggle(task);
                }}
              />
            ))}
          </ul>
        </section>
      )}
      <SampleRows />
    </div>
  );
}

export function Home({ state, lastUpdate, now, onOpen, onToggle }: TasksProps) {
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
        <Weather view={view} settings={settings} onOpen={() => onOpen({ name: 'weather' })} />
        <Today state={state} now={now} onOpen={onOpen} onToggle={onToggle} />
      </div>
    </Screen>
  );
}
