import type { CalendarEvent, Person } from '../shared/api.ts';
import styles from './People.module.css';

export type Owners = Person[] | 'everyone' | 'nobody';

/** Whose an event is, as the display shows it. With two people, both names say more. */
export function ownersOf(event: CalendarEvent, people: Person[]): Owners {
  const owners = people.filter(({ id }) => event.people.includes(id));
  if (owners.length === 0) return 'nobody';
  return owners.length === people.length && people.length >= 3 ? 'everyone' : owners;
}

/** Everyone's and nobody's differ in shape, and not only in color. */
export function PersonBar({ owners, label }: { owners: Owners; label?: string | undefined }) {
  const kind = typeof owners === 'string' ? styles[owners] : '';
  return (
    <div className={`${styles.bar} ${kind}`} {...(label && { role: 'img', 'aria-label': label })}>
      {typeof owners !== 'string' &&
        owners.map(({ id, color }) => <span key={id} style={{ background: `var(--${color})` }} />)}
    </div>
  );
}

interface Props {
  people: Person[];
  chosen: Person | null;
  onChoose: (id: Person['id'] | null) => void;
}

/** Everyone with their color. Touching someone shows only their events, and again everyone's. */
export function PeopleLegend({ people, chosen, onChoose }: Props) {
  // Six ordinary names fit in full with less space around them.
  const tight = people.length > 5 ? styles.tight : '';
  return (
    <div className={`${styles.legend} ${tight}`} role="group" aria-label="Show one person’s events">
      {people.map(({ id, name, color }) => {
        const isChosen = id === chosen?.id;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={isChosen}
            className={chosen && !isChosen ? styles.other : undefined}
            onClick={() => onChoose(isChosen ? null : id)}
          >
            <span className={styles.color} style={{ background: `var(--${color})` }} />
            <span className={styles.name}>{name}</span>
            {isChosen && (
              <svg viewBox="0 0 40 40" aria-hidden="true">
                <path d="M11 11L29 29M29 11L11 29" />
              </svg>
            )}
          </button>
        );
      })}
    </div>
  );
}
