import { useState } from 'react';
import { PARTS_OF_DAY, type HubState, type ListedTask, type Person } from '../shared/api.ts';
import { daysBetween } from '../shared/days.ts';
import styles from './Tasks.module.css';
import type { Change } from './hub.ts';
import { localDate, longDate, weekdayOf } from './local-time.ts';
import { connectionNotice, Screen, type ScreenProps } from './Screen.tsx';

export interface TasksProps extends ScreenProps {
  onToggle: (task: ListedTask) => void;
}

const isSame = (a: ListedTask, b: ListedTask) => a.id === b.id && a.dueOn === b.dueOn;

/** Whether doing this task leaves nothing on the list to do. */
export const isLastTask = (listed: ListedTask[], task: ListedTask) =>
  listed.every((other) => other.done || isSame(other, task));

/** Marks a task as done, or a done one as not done. */
export function toggleTask(task: ListedTask): Change {
  const done = !task.done;
  return {
    path: `/api/tasks/${task.id}/completions/${task.dueOn}`,
    method: done ? 'PUT' : 'DELETE',
    apply: (state) => ({
      ...state,
      tasks: {
        ...state.tasks,
        listed: state.tasks.listed.map((other) =>
          isSame(other, task) ? { ...other, done } : other,
        ),
      },
    }),
    failure: 'Task was not saved. Try again.',
  };
}

/** Today's tasks, or null when the hub has not said yet what is due today. */
export const tasksToday = ({ tasks, settings }: HubState, now: number): ListedTask[] | null =>
  tasks.date === localDate(now, settings.timeZone) ? tasks.listed : null;

/** Overdue tasks first, then the others for today, those without a date, and those that are done. */
const byUrgency = (tasks: ListedTask[]) => {
  const rank = ({ done, undated, overdueSince }: ListedTask) =>
    done ? 3 : undated ? 2 : overdueSince ? 0 : 1;
  return tasks.toSorted((a, b) => rank(a) - rank(b));
};

const HOLD_MS = 10_000;

/**
 * The order for Home. After a touch, every row keeps its place for a while, so that nothing moves
 * under the finger and a second touch undoes the first.
 */
export function useHomeOrder(tasks: ListedTask[], now: number) {
  const [held, setHeld] = useState<{ order: ListedTask[]; until: number } | null>(null);
  let order = byUrgency(tasks);
  if (held && now < held.until) {
    const place = (task: ListedTask) => {
      const index = held.order.findIndex((other) => isSame(other, task));
      return index < 0 ? Infinity : index;
    };
    order = order.toSorted((a, b) => (place(a) === place(b) ? 0 : place(a) - place(b)));
  }
  return { order, hold: () => setHeld({ order, until: Date.now() + HOLD_MS }) };
}

const icons = {
  done: 'M8 21L16 29L32 11',
  overdue: 'M20 5a15 15 0 1 0 0.01 0M20 12V20L26 24',
  open: 'M15 8L27 20L15 32',
};

function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={styles.icon}>
      <path d={icons[name]} />
    </svg>
  );
}

const capitalized = (text: string) => text[0]!.toUpperCase() + text.slice(1);

/** Such as "Tuesday", or "December 29" once a weekday could mean another week. */
const sinceText = (date: string, today: string) =>
  daysBetween(date, today) < 6 ? weekdayOf(date) : longDate(date);

interface RowProps {
  task: ListedTask;
  people: Person[];
  today: string;
  /** On Home, long names are cut off, and the part of the day is not a heading. */
  brief?: boolean;
  onToggle: (task: ListedTask) => void;
}

/** Whether a row on Home has a second line, which makes it taller. */
export const hasDetail = ({ done, overdueSince, partOfDay }: ListedTask) =>
  Boolean((!done && overdueSince) || partOfDay);

export function TaskRow({ task, people, today, brief = false, onToggle }: RowProps) {
  const { name, done, overdueSince, partOfDay, personId } = task;
  const person = people.find(({ id }) => id === personId);
  const color = person ? `var(--${person.color})` : 'var(--ink-muted)';
  return (
    <li className={styles.item}>
      <button
        type="button"
        className={`${styles.task} ${brief ? styles.brief : ''}`}
        aria-pressed={done}
        onClick={() => onToggle(task)}
      >
        <span
          className={styles.circle}
          style={{ borderColor: color, ...(done && { background: color }) }}
        >
          {done && <Icon name="done" />}
        </span>
        <span className={styles.text}>
          <span className={styles.name}>{name}</span>
          {!done && overdueSince ? (
            <span className={styles.overdue}>
              <Icon name="overdue" />
              <span>Overdue since {sinceText(overdueSince, today)}</span>
            </span>
          ) : (
            brief && partOfDay && <span className={styles.part}>{capitalized(partOfDay)}</span>
          )}
        </span>
        {person && (
          <span className={styles.person} style={{ color }}>
            {person.name}
          </span>
        )}
      </button>
    </li>
  );
}

/** Rows as tall as those on Home with one line and with two, to measure and not to see. */
export function SampleRows() {
  return (
    <ul className={styles.samples} aria-hidden="true">
      {[1, 2].map((lines) => (
        <li key={lines} className={`${styles.task} ${styles.brief}`}>
          <span className={styles.text}>
            <span className={styles.name}>0</span>
            {lines === 2 && <span className={styles.part}>0</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** How far the family is with today's tasks. */
export function Progress({ tasks }: { tasks: ListedTask[] | null }) {
  const done = tasks?.filter((task) => task.done).length;
  return (
    <span className={styles.progress}>
      {!tasks ? (
        'Unavailable'
      ) : tasks.length === 0 ? (
        'None today'
      ) : done === tasks.length ? (
        <>
          <Icon name="done" />
          All done
        </>
      ) : (
        `${done} of ${tasks.length} done`
      )}
    </span>
  );
}

/** Beside a heading, for what does not fit below it. */
export function MoreButton({ count, of, onClick }: { count: number; of: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className={styles.more}
      aria-label={`${count} more ${of}`}
      onClick={onClick}
    >
      {count} more
      <Icon name="open" />
    </button>
  );
}

export function TasksScreen({ state, lastUpdate, now, onOpen, onToggle }: TasksProps) {
  const { settings, people, tasks, manageUrl } = state;
  const listed = tasksToday(state, now);
  const today = localDate(now, settings.timeZone);
  return (
    <Screen name="tasks" onOpen={onOpen} notice={connectionNotice(lastUpdate, now, settings)}>
      <div className={styles.screen}>
        <header className={styles.heading}>
          <h1>Tasks</h1>
          {tasks.exist && listed && listed.length > 0 && <Progress tasks={listed} />}
        </header>
        {!tasks.exist ? (
          <div className={styles.message}>
            <h2>No tasks yet</h2>
            <p>Add them on a phone on the home Wi-Fi, at this address:</p>
            <p className={styles.address}>{manageUrl}</p>
          </div>
        ) : !listed ? (
          <div className={styles.message}>
            <h2>Today’s tasks are unavailable</h2>
            <p>They come back when the hub answers.</p>
          </div>
        ) : listed.length === 0 ? (
          <div className={styles.message}>
            <h2>No tasks today</h2>
          </div>
        ) : (
          <div className={styles.groups} data-testid="tasks">
            {[...PARTS_OF_DAY, null, 'undated' as const].map((part) => {
              const group = listed.filter((task) =>
                part === 'undated' ? task.undated : !task.undated && task.partOfDay === part,
              );
              if (group.length === 0) return null;
              const name =
                part === 'undated' ? 'No due date' : part ? capitalized(part) : 'Any time today';
              return (
                <section key={name} aria-label={name}>
                  <h2>{name}</h2>
                  <ul className={styles.list}>
                    {group.map((task) => (
                      <TaskRow
                        key={`${task.id} ${task.dueOn}`}
                        task={task}
                        people={people}
                        today={today}
                        onToggle={onToggle}
                      />
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </Screen>
  );
}
