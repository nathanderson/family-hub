import { createContext, useContext, type ReactNode } from 'react';
import type { HubState, Person, Settings } from '../shared/api.ts';
import { isNotUpdating } from './freshness.ts';
import { timeText } from './local-time.ts';
import styles from './Screen.module.css';

/** `day` and `dinner` belong to the week, and `weather` and `about` lie over other screens, so none has a destination of its own. */
export type View =
  | { name: 'home' }
  | { name: 'week' }
  | { name: 'day'; date: string }
  | { name: 'dinner'; date: string }
  | { name: 'tasks' }
  | { name: 'weather' }
  | { name: 'about' };
type Destination = 'home' | 'week' | 'tasks';

/** What every screen is given. */
export interface ScreenProps {
  state: HubState;
  /** When the hub last answered. */
  lastUpdate: number;
  now: number;
  onOpen: (view: View) => void;
}

/** What Our Week and a day opened from it are given as well. */
export interface WeekProps extends ScreenProps {
  /** Whose events to show, or null for everyone's. */
  person: Person | null;
  onPerson: (id: Person['id'] | null) => void;
}

const calendarIcon = (
  <>
    <rect x="6" y="9" width="28" height="25" rx="5" />
    <path d="M6 17H34M14 5V12M26 5V12" />
  </>
);
const icons = {
  home: <path d="M6 19L20 7L34 19M10 17V33H30V17" />,
  calendar: calendarIcon,
  tasks: <path d="M6 11L10 15L16 7M22 11H35M6 28L10 32L16 24M22 28H35" />,
  info: (
    <>
      <circle cx="20" cy="20" r="15" />
      <path d="M20 19V27M20 13V13.01" />
    </>
  ),
  close: <path d="M9 9L31 31M31 9L9 31" />,
  disconnected: (
    <>
      <path d="M5 16A22 22 0 0 1 35 16M11 23A13 13 0 0 1 29 23M7 35L33 7" />
      <circle cx="20" cy="31" r="1.5" />
    </>
  ),
};

function Icon({ name, className }: { name: keyof typeof icons; className: string | undefined }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={className}>
      {icons[name]}
    </svg>
  );
}

/** Says for a short while that a change was not saved, on whichever screen is open. */
export const NotSaved = createContext<string | null>(null);

export interface NoticeText {
  icon: 'calendar' | 'disconnected';
  text: string;
}

/** Says so when the hub has not answered for a while. */
export function connectionNotice(
  lastUpdate: number,
  now: number,
  { timeZone, clockFormat }: Settings,
): NoticeText | null {
  if (!isNotUpdating(lastUpdate, now)) return null;
  const since = timeText(lastUpdate, timeZone, clockFormat);
  return { icon: 'disconnected', text: `Not updating since ${since}` };
}

const DESTINATIONS: { name: Destination; icon: 'home' | 'calendar' | 'tasks'; label: string }[] = [
  { name: 'home', icon: 'home', label: 'Home' },
  { name: 'week', icon: 'calendar', label: 'Our Week' },
  { name: 'tasks', icon: 'tasks', label: 'Tasks' },
];

interface Props {
  name: Destination | 'weather' | 'about';
  onOpen: (view: View) => void;
  /** Gives the screen an X in the corner, which does this. */
  onClose?: () => void;
  notice?: NoticeText | null | undefined;
  /** Takes the place of a notice, which then goes on a line of its own. */
  legend?: ReactNode;
  children: ReactNode;
}

/**
 * The frame around every screen: its content, then a notice or a legend and the way to About, then
 * navigation.
 */
export function Screen({ name, onOpen, onClose, notice: usual, legend, children }: Props) {
  const notSaved = useContext(NotSaved);
  const notice: typeof usual = notSaved ? { icon: 'disconnected', text: notSaved } : usual;
  const noticeText = notice && (
    <div className={styles.notice} role="status">
      <Icon name={notice.icon} className={styles.noticeIcon} />
      {notice.text}
    </div>
  );
  return (
    <div className={styles.screen}>
      <main className={styles.content}>
        {onClose && (
          <button type="button" className={styles.close} aria-label="Close" onClick={onClose}>
            <Icon name="close" className={styles.closeIcon} />
          </button>
        )}
        {children}
      </main>
      {legend && noticeText && <div className={styles.above}>{noticeText}</div>}
      <footer className={styles.footer}>
        {legend || noticeText}
        {name !== 'about' && (
          <button
            type="button"
            className={styles.info}
            aria-label="About Family Hub"
            onClick={() => onOpen({ name: 'about' })}
          >
            <Icon name="info" className={styles.infoIcon} />
          </button>
        )}
      </footer>
      <nav className={styles.navigation} aria-label="Screens">
        {DESTINATIONS.map((destination) => (
          <button
            key={destination.name}
            type="button"
            aria-current={destination.name === name ? 'page' : undefined}
            onClick={() => onOpen({ name: destination.name })}
          >
            <Icon name={destination.icon} className={styles.navigationIcon} />
            {destination.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
