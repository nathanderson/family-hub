import { useRef, useState } from 'react';
import type { ManageState } from '../shared/api.ts';
import { ask, Refused } from './ask.ts';
import {
  Icon,
  problemOf,
  ProblemText,
  Status,
  type Problem,
  type SectionProps,
} from './manage-parts.tsx';
import styles from './ManagePage.module.css';

/** What came of the last change, to say beside its calendar. */
interface Outcome {
  calendar: string;
  done: string | null;
  problem: Problem | null;
}

/** Whose each calendar is. The calendars themselves are in the hub's configuration. */
export function CalendarsSection({ state: { people, calendars }, onState, reload }: SectionProps) {
  /** Choices the hub has not confirmed yet, by calendar. */
  const [waiting, setWaiting] = useState<Record<string, number | null>>({});
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  /** One after the other, because every answer holds the whole state. */
  const queue = useRef(Promise.resolve());

  const link = (calendar: string, personId: number | null) => {
    setWaiting((all) => ({ ...all, [calendar]: personId }));
    setOutcome(null);
    const person = people.find(({ id }) => id === personId);
    const path = `/api/calendar-links/${encodeURIComponent(calendar)}`;
    const save = async () => {
      try {
        onState(
          await (person
            ? ask<ManageState>('PUT', path, { personId })
            : ask<ManageState>('DELETE', path)),
        );
        const done = person
          ? `${calendar} is now linked to ${person.name}`
          : `${calendar} is now linked to nobody`;
        setOutcome({ calendar, done, problem: null });
      } catch (error) {
        setOutcome({ calendar, done: null, problem: problemOf(error) });
        if (error instanceof Refused) await reload();
      }
      // Unless there has been another choice for it in the meantime.
      setWaiting((all) => {
        const { [calendar]: chosen, ...others } = all;
        return chosen === personId ? others : all;
      });
    };
    queue.current = queue.current.then(save);
  };

  if (calendars.length === 0) {
    return (
      <>
        <h1>Calendars</h1>
        <div className={styles.empty}>
          <p>No calendars set up</p>
          <p className={styles.explanation}>
            Add them to the hub’s configuration, on the computer it runs on. Then link them to
            people here.
          </p>
        </div>
      </>
    );
  }
  if (people.length === 0) {
    return (
      <>
        <h1>Calendars</h1>
        <div className={styles.empty}>
          <p>No people to link to yet</p>
          <p className={styles.explanation}>
            Add your family first. Then choose here whose each calendar is.
          </p>
          <a className={styles.button} href="#people">
            Add people
          </a>
        </div>
        <ul className={styles.list}>
          {calendars.map(({ name }) => (
            <li key={name} className={styles.calendar}>
              {name}
            </li>
          ))}
        </ul>
      </>
    );
  }
  return (
    <>
      <h1>Calendars</h1>
      <p className={styles.explanation}>
        Link a calendar to a person and all of its events are theirs. Leave shared calendars linked
        to nobody: their events go to the people named in the titles.
      </p>
      <ul className={styles.list}>
        {calendars.map(({ name, personId }, i) => {
          const chosen = Object.hasOwn(waiting, name) ? waiting[name] : personId;
          const person = people.find(({ id }) => id === chosen);
          const own = outcome?.calendar === name ? outcome : null;
          return (
            <li key={name} className={styles.calendar}>
              <label htmlFor={`calendar-${i}`}>{name}</label>
              <div className={styles.choice}>
                <span
                  className={`${styles.dot} ${person ? '' : styles.nobody}`}
                  style={person && { background: `var(--${person.color})` }}
                />
                <select
                  id={`calendar-${i}`}
                  value={person?.id ?? ''}
                  aria-describedby={own?.problem ? `calendar-${i}-problem` : undefined}
                  onChange={({ target }) =>
                    link(name, target.value === '' ? null : Number(target.value))
                  }
                >
                  <option value="">Nobody</option>
                  {people.map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
                <Icon name="open" />
              </div>
              {own?.problem && <ProblemText problem={own.problem} id={`calendar-${i}-problem`} />}
              <Status done={own?.done ?? null} />
            </li>
          );
        })}
      </ul>
    </>
  );
}
