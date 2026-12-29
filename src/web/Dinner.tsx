import type { Dinner, Meal } from '../shared/api.ts';
import { byName } from '../shared/meals.ts';
import dayStyles from './DayScreen.module.css';
import styles from './Dinner.module.css';
import type { Change } from './hub.ts';
import { localDate, shortDate, weekdayOf } from './local-time.ts';
import { connectionNotice, Screen, type ScreenProps } from './Screen.tsx';

export const dinnerOn = (date: string, dinners: Dinner[]): Meal | undefined =>
  dinners.find((dinner) => dinner.date === date)?.meal;

/** Makes a meal the dinner of a day, or with null leaves the day without one. */
export function chooseDinner(date: string, meal: Meal | null): Change {
  return {
    path: `/api/dinners/${date}`,
    ...(meal ? { method: 'PUT', body: { mealId: meal.id } } : { method: 'DELETE' }),
    apply: (state) => ({
      ...state,
      dinners: [
        ...state.dinners.filter((dinner) => dinner.date !== date),
        ...(meal ? [{ date, meal }] : []),
      ],
    }),
    failure: 'Dinner was not saved. Try again.',
  };
}

const icons = {
  dinner: 'M12 5V35M5 5V12a7 7 0 0 0 14 0V5M30 35V5c-5 3-7 9-7 17h7',
  open: 'M15 8L27 20L15 32',
  chosen: 'M8 21L16 29L32 11',
};

function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={styles.icon}>
      <path d={icons[name]} />
    </svg>
  );
}

/** A day's dinner, in the columns of its events. It is larger on Home, to be read from a distance. */
export function DinnerRow({ name, size = 'near' }: { name: string; size?: 'wall' | 'near' }) {
  return (
    <div className={`${styles.row} ${size === 'wall' ? styles.wall : ''}`} data-testid="dinner">
      <span className={styles.rowLabel}>Dinner</span>
      <Icon name="dinner" />
      <span className={styles.rowName}>{name}</span>
    </div>
  );
}

/** The dinner of the day that is open, which leads to the meals to choose from. */
export function DinnerControl({ meal, onClick }: { meal: Meal | undefined; onClick: () => void }) {
  return (
    <button type="button" className={styles.control} onClick={onClick}>
      <Icon name="dinner" />
      <span className={styles.current}>
        <span className={styles.label}>Dinner</span>
        <span className={meal ? styles.name : styles.none}>{meal?.name ?? 'Not planned'}</span>
      </span>
      <span className={styles.label}>{meal ? 'Change' : 'Choose'}</span>
      <Icon name="open" />
    </button>
  );
}

interface Props extends ScreenProps {
  date: string;
  onChoose: (meal: Meal | null) => void;
}

export function DinnerScreen({ state, lastUpdate, now, onOpen, date, onChoose }: Props) {
  const { settings, meals, dinners, manageUrl } = state;
  const current = dinnerOn(date, dinners);
  // The day may have a meal that has been removed from the list since.
  const choices =
    current && !meals.some(({ id }) => id === current.id) ? [...meals, current].sort(byName) : meals;
  const day = date === localDate(now, settings.timeZone) ? 'Today' : weekdayOf(date);
  const back = () => onOpen({ name: 'day', date });
  return (
    <Screen name="week" onOpen={onOpen} notice={connectionNotice(lastUpdate, now, settings)}>
      <div className={dayStyles.screen}>
        <button type="button" className={dayStyles.back} onClick={back}>
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <path d="M25 8L13 20L25 32" />
          </svg>
          {`Back to ${day}`}
        </button>
        <header className={dayStyles.heading}>
          <h2>Dinner</h2>
          <span className={dayStyles.date}>{`${day}, ${shortDate(date)}`}</span>
        </header>
        {choices.length > 0 && (
          <>
            <button
              type="button"
              className={`${styles.choice} ${styles.clear}`}
              aria-pressed={!current}
              onClick={() => (current ? onChoose(null) : back())}
            >
              No dinner planned
              {!current && <Icon name="chosen" />}
            </button>
            <div className={styles.choices} data-testid="meals">
              {choices.map((meal) => {
                const isCurrent = meal.id === current?.id;
                return (
                  <button
                    key={meal.id}
                    type="button"
                    className={styles.choice}
                    aria-pressed={isCurrent}
                    onClick={() => (isCurrent ? back() : onChoose(meal))}
                  >
                    <span className={styles.choiceName}>{meal.name}</span>
                    {isCurrent && <Icon name="chosen" />}
                  </button>
                );
              })}
            </div>
          </>
        )}
        {meals.length === 0 && (
          <div className={styles.empty}>
            <h3>No meals yet</h3>
            <p>Add them on a phone on the home Wi-Fi, at this address:</p>
            <p className={styles.address}>{manageUrl}</p>
          </div>
        )}
      </div>
    </Screen>
  );
}
