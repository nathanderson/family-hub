import type { Calendar, Settings } from '../shared/api.ts';
import styles from './Events.module.css';
import { timeText } from './local-time.ts';
import type { DayEvent } from './schedule.ts';

/**
 * - `wall`: large, for reading across the room.
 * - `whole`: as large, with long titles and places in full.
 * - `near`: smaller, for reading up close.
 * - `line`: as small, on one line, without end times and places. A long title takes the place of
 *   the calendar's name.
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

interface Props {
  events: DayEvent[];
  calendars: Calendar[];
  settings: Settings;
  size?: EventSize;
  /** How many more events there are than those listed. */
  hidden?: number;
}

/** Has to be placed in an element with the `columns` class, which aligns the rows. */
export function EventList({ events, calendars, settings, size = 'wall', hidden = 0 }: Props) {
  return (
    <ul className={`${styles.list} ${styles[size]}`}>
      {events.map((dayEvent) => {
        const { id, title, place, calendar } = dayEvent.event;
        const { name, color } = calendars[calendar]!;
        const [first, second] = times(dayEvent, settings, size);
        return (
          <li key={id} className={styles.event}>
            <div className={styles.times}>
              <div className={styles.time}>{first}</div>
              {second && <div className={styles.secondTime}>{second}</div>}
            </div>
            <div className={styles.bar} style={{ background: `var(--${color})` }} />
            <div className={styles.details}>
              <div className={styles.title}>{title}</div>
              <div className={styles.origin}>
                <span style={{ color: `var(--${color})` }}>{name}</span>
                {place && size !== 'line' && ` · ${place}`}
              </div>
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
export function Quiet({ title, children }: { title: string; children?: string }) {
  return (
    <div className={styles.quiet}>
      <p>{title}</p>
      {children && <p>{children}</p>}
    </div>
  );
}

export function NoCalendars() {
  return <Quiet title="No calendars set up">Add them to the hub’s configuration.</Quiet>;
}
