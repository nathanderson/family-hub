import { Fragment, type ReactNode } from 'react';
import type { Calendar, Person, Settings } from '../shared/api.ts';
import styles from './Events.module.css';
import { timeText } from './local-time.ts';
import { ownersOf, PersonBar, type Owners } from './People.tsx';
import type { DayEvent } from './schedule.ts';

/**
 * - `wall`: large, for reading across the room.
 * - `whole`: as large, with long titles and places in full, and the calendar's name.
 * - `near`: smaller, for reading up close, beside a legend that names the people.
 * - `line`: as small, on one line, without end times and places. A long title takes the place of
 *   what follows it.
 */
export type EventSize = 'wall' | 'whole' | 'near' | 'line';

function times(
  { start, end }: DayEvent,
  { timeZone, clockFormat }: Settings,
  size: EventSize,
): [string, string?] {
  const text = (time: number) => timeText(time, timeZone, clockFormat);
  if (start === null) {
    if (end === null) return ['All day'];
    return size === 'line' ? [`to ${text(end)}`] : ['Until', text(end)];
  }
  if (size === 'line' || end === null || end === start) return [text(start)];
  return [text(start), `to ${text(end)}`];
}

/** What follows the title: whose the event is, or else its calendar, and where it is. */
function origin(owners: Owners, calendar: string, place: string | null, size: EventSize) {
  const parts: ReactNode[] = [];
  if (owners === 'everyone') parts.push(<span className={styles.everyone}>Everyone</span>);
  else if (owners !== 'nobody' && (size === 'wall' || size === 'whole')) {
    parts.push(
      owners.map(({ id, name, color }, i) => (
        <Fragment key={id}>
          {i > 0 && ', '}
          <span style={{ color: `var(--${color})` }}>{name}</span>
        </Fragment>
      )),
    );
  }
  if (owners === 'nobody' || size === 'whole') parts.push(calendar);
  if (place && size !== 'line') parts.push(place);
  return parts.map((part, i) => (
    <Fragment key={i}>
      {i > 0 && ' · '}
      {part}
    </Fragment>
  ));
}

interface Props {
  events: DayEvent[];
  calendars: Calendar[];
  people: Person[];
  settings: Settings;
  size?: EventSize;
  /** How many more events there are than those listed. */
  hidden?: number;
}

/** Has to be placed in an element with the `columns` class, which aligns the rows. */
export function EventList({ events, calendars, people, settings, size = 'wall', hidden = 0 }: Props) {
  return (
    <ul className={`${styles.list} ${styles[size]}`}>
      {events.map((dayEvent) => {
        const { id, title, place, calendar } = dayEvent.event;
        const owners = ownersOf(dayEvent.event, people);
        const from = origin(owners, calendars[calendar]!.name, place, size);
        // Where only the legend gives the names, the bar says them to a screen reader.
        const isNamed = typeof owners === 'string' || size === 'wall' || size === 'whole';
        const [first, second] = times(dayEvent, settings, size);
        return (
          <li key={id} className={styles.event}>
            <div className={styles.times}>
              <div className={styles.time}>{first}</div>
              {second && <div className={styles.secondTime}>{second}</div>}
            </div>
            <PersonBar
              owners={owners}
              label={isNamed ? undefined : owners.map(({ name }) => name).join(', ')}
            />
            <div className={styles.details}>
              <div className={styles.title}>{title}</div>
              {from.length > 0 && <div className={styles.origin}>{from}</div>}
            </div>
          </li>
        );
      })}
      {hidden > 0 && <li className={styles.hidden}>{hidden} more</li>}
    </ul>
  );
}

export const columns = styles.columns;

/** Takes the place of a list with nothing in it. */
export function Quiet({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className={styles.quiet}>
      <p>{title}</p>
      {children && <p>{children}</p>}
    </div>
  );
}

export function NoCalendars({ manageUrl }: { manageUrl: string }) {
  return (
    <Quiet title="No calendars set up">
      Add them on a phone, at <span className={styles.address}>{manageUrl}</span>
    </Quiet>
  );
}
