import { useState } from 'react';
import { PARTS_OF_DAY, type HubState, type ListedChore, type Person } from '../shared/api.ts';
import { daysBetween } from '../shared/days.ts';
import styles from './Chores.module.css';
import type { Change } from './hub.ts';
import { localDate, longDate, weekdayOf } from './local-time.ts';
import { connectionNotice, Screen, type ScreenProps } from './Screen.tsx';

export interface ChoresProps extends ScreenProps {
  onToggle: (chore: ListedChore) => void;
}

const isSame = (a: ListedChore, b: ListedChore) => a.id === b.id && a.dueOn === b.dueOn;

/** Marks a chore as done, or a done one as not done. */
export function toggleChore(chore: ListedChore): Change {
  const done = !chore.done;
  return {
    path: `/api/chores/${chore.id}/completions/${chore.dueOn}`,
    method: done ? 'PUT' : 'DELETE',
    apply: (state) => ({
      ...state,
      chores: {
        ...state.chores,
        listed: state.chores.listed.map((other) =>
          isSame(other, chore) ? { ...other, done } : other,
        ),
      },
    }),
    failure: 'Chore was not saved. Try again.',
  };
}

/** Today's chores, or null when the hub has not said yet what is due today. */
export const choresToday = ({ chores, settings }: HubState, now: number): ListedChore[] | null =>
  chores.date === localDate(now, settings.timeZone) ? chores.listed : null;

/** Overdue chores first, then the others that are left to do, then those that are done. */
const byUrgency = (chores: ListedChore[]) => {
  const rank = ({ done, overdueSince }: ListedChore) => (done ? 2 : overdueSince ? 0 : 1);
  return chores.toSorted((a, b) => rank(a) - rank(b));
};

const HOLD_MS = 10_000;

/**
 * The order for Home. After a touch, every row keeps its place for a while, so that nothing moves
 * under the finger and a second touch undoes the first.
 */
export function useHomeOrder(chores: ListedChore[], now: number) {
  const [held, setHeld] = useState<{ order: ListedChore[]; until: number } | null>(null);
  let order = byUrgency(chores);
  if (held && now < held.until) {
    const place = (chore: ListedChore) => {
      const index = held.order.findIndex((other) => isSame(other, chore));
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
  chore: ListedChore;
  people: Person[];
  today: string;
  /** On Home, long names are cut off, and the part of the day is not a heading. */
  brief?: boolean;
  onToggle: (chore: ListedChore) => void;
}

/** Whether a row on Home has a second line, which makes it taller. */
export const hasDetail = ({ done, overdueSince, partOfDay }: ListedChore) =>
  Boolean((!done && overdueSince) || partOfDay);

export function ChoreRow({ chore, people, today, brief = false, onToggle }: RowProps) {
  const { name, done, overdueSince, partOfDay, personId } = chore;
  const person = people.find(({ id }) => id === personId);
  const color = person ? `var(--${person.color})` : 'var(--ink-muted)';
  return (
    <li className={styles.item}>
      <button
        type="button"
        className={`${styles.chore} ${brief ? styles.brief : ''}`}
        aria-pressed={done}
        onClick={() => onToggle(chore)}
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
        <li key={lines} className={`${styles.chore} ${styles.brief}`}>
          <span className={styles.text}>
            <span className={styles.name}>0</span>
            {lines === 2 && <span className={styles.part}>0</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** How far the family is with today's chores. */
export function Progress({ chores }: { chores: ListedChore[] | null }) {
  const done = chores?.filter((chore) => chore.done).length;
  return (
    <span className={styles.progress}>
      {!chores ? (
        'Unavailable'
      ) : chores.length === 0 ? (
        'None today'
      ) : done === chores.length ? (
        <>
          <Icon name="done" />
          All done
        </>
      ) : (
        `${done} of ${chores.length} done`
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

export function ChoresScreen({ state, lastUpdate, now, onOpen, onToggle }: ChoresProps) {
  const { settings, people, chores, manageUrl } = state;
  const listed = choresToday(state, now);
  const today = localDate(now, settings.timeZone);
  return (
    <Screen name="chores" onOpen={onOpen} notice={connectionNotice(lastUpdate, now, settings)}>
      <div className={styles.screen}>
        <header className={styles.heading}>
          <h1>Chores</h1>
          {chores.exist && listed && listed.length > 0 && <Progress chores={listed} />}
        </header>
        {!chores.exist ? (
          <div className={styles.message}>
            <h2>No chores yet</h2>
            <p>Add them on a phone on the home Wi-Fi, at this address:</p>
            <p className={styles.address}>{manageUrl}</p>
          </div>
        ) : !listed ? (
          <div className={styles.message}>
            <h2>Today’s chores are unavailable</h2>
            <p>They come back when the hub answers.</p>
          </div>
        ) : listed.length === 0 ? (
          <div className={styles.message}>
            <h2>No chores today</h2>
          </div>
        ) : (
          <div className={styles.groups} data-testid="chores">
            {[...PARTS_OF_DAY, null].map((part) => {
              const group = listed.filter(({ partOfDay }) => partOfDay === part);
              if (group.length === 0) return null;
              const name = part ? capitalized(part) : 'Any time';
              return (
                <section key={name} aria-label={name}>
                  <h2>{name}</h2>
                  <ul className={styles.list}>
                    {group.map((chore) => (
                      <ChoreRow
                        key={`${chore.id} ${chore.dueOn}`}
                        chore={chore}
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
