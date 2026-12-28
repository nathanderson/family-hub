import { useCallback, useEffect, useState, useSyncExternalStore, type ComponentType } from 'react';
import type { ManageState } from '../shared/api.ts';
import { ask } from './ask.ts';
import { CalendarsSection } from './CalendarsSection.tsx';
import { ChoresSection } from './ChoresSection.tsx';
import { CHECK_WIFI, ProblemText, type SectionProps } from './manage-parts.tsx';
import styles from './ManagePage.module.css';
import { MealsSection } from './MealsSection.tsx';
import { PeopleSection } from './PeopleSection.tsx';

/** The first opens when the address names none, as the one on the display does. */
const SECTIONS: { name: string; label: string; Section: ComponentType<SectionProps> }[] = [
  { name: 'meals', label: 'Meals', Section: MealsSection },
  { name: 'chores', label: 'Chores', Section: ChoresSection },
  { name: 'people', label: 'People', Section: PeopleSection },
  { name: 'calendars', label: 'Calendars', Section: CalendarsSection },
];

const onHashChange = (listener: () => void) => {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
};

/** What the family manages on a phone. The section is in the address, for the back button. */
export function ManagePage() {
  const hash = useSyncExternalStore(onHashChange, () => window.location.hash.slice(1));
  const { name, label, Section } = SECTIONS.find((section) => section.name === hash) ?? SECTIONS[0]!;
  const [state, setState] = useState<ManageState | null>(null);
  const [unreachable, setUnreachable] = useState(false);

  const load = useCallback(async () => {
    try {
      setState(await ask<ManageState>('GET', '/api/manage'));
      setUnreachable(false);
    } catch {
      setUnreachable(true);
    }
  }, []);
  useEffect(() => {
    void load();
    // Someone else may have changed something while the phone was in a pocket.
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [load]);

  return (
    <main className={styles.page}>
      <nav className={styles.sections} aria-label="Sections">
        {SECTIONS.map((section) => (
          <a
            key={section.name}
            href={`#${section.name}`}
            aria-current={section.name === name ? 'page' : undefined}
          >
            {section.label}
          </a>
        ))}
      </nav>
      {state ? (
        <Section state={state} onState={setState} reload={load} />
      ) : (
        <h1>{label}</h1>
      )}
      {!state && unreachable && (
        <div className={styles.empty}>
          <ProblemText
            problem={{ text: `The hub can’t be reached. ${CHECK_WIFI}`, inName: false }}
          />
          <button type="button" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}
    </main>
  );
}
