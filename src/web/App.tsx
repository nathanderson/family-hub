import { useCallback, useState } from 'react';
import type { ListedChore, Person } from '../shared/api.ts';
import { daysFrom } from '../shared/days.ts';
import { AboutScreen } from './AboutScreen.tsx';
import { ChoresScreen, toggleChore } from './Chores.tsx';
import { DayScreen } from './DayScreen.tsx';
import { chooseDinner, DinnerScreen } from './Dinner.tsx';
import { ErrorBoundary } from './ErrorBoundary.tsx';
import { Home } from './Home.tsx';
import { useHub, useNow } from './hub.ts';
import { useIdle } from './idle.ts';
import { localDate } from './local-time.ts';
import { FullScreenMessage } from './Message.tsx';
import type { PageInfo } from './reload.ts';
import { NotSaved, type View } from './Screen.tsx';
import { WeekScreen } from './WeekScreen.tsx';

interface Props {
  page: PageInfo;
  reload: () => void;
}

function Display({ page, reload }: Props) {
  const [view, setView] = useState<View>({ name: 'home' });
  /** Whose events Our Week shows, or null for everyone's. */
  const [chosen, setChosen] = useState<Person['id'] | null>(null);
  const open = useCallback((view: View) => {
    setView(view);
    // Whoever opens Our Week next expects to see everything.
    if (['home', 'about', 'chores'].includes(view.name)) setChosen(null);
  }, []);
  const isIdle = useIdle(useCallback(() => open({ name: 'home' }), [open]));
  const { hub, change, notSaved } = useHub(page, reload, isIdle);
  const now = useNow();
  // Without the hub's settings the time zone is unknown, so no time is better than a wrong one.
  if (hub.status === 'starting') return null;
  if (hub.status === 'unreached') {
    return (
      <FullScreenMessage title="Can’t reach the hub">Trying again in a few seconds.</FullScreenMessage>
    );
  }
  const person = hub.state.people.find(({ id }) => id === chosen) ?? null;
  // Forgotten once removed, because the hub may give the same number to someone new.
  if (chosen !== null && !person) setChosen(null);
  const props = { state: hub.state, lastUpdate: hub.lastUpdate, now, onOpen: open };
  const choresProps = {
    ...props,
    onToggle: (chore: ListedChore) => change(toggleChore(chore)),
  };
  const weekProps = { ...props, person, onPerson: setChosen };
  const screen = () => {
    if (view.name === 'home') return <Home {...choresProps} />;
    if (view.name === 'chores') return <ChoresScreen {...choresProps} />;
    if (view.name === 'about') return <AboutScreen {...props} />;
    // A day left open at midnight may no longer be one of the week's.
    const days = daysFrom(localDate(now, hub.state.settings.timeZone));
    if (view.name === 'week' || !days.includes(view.date)) return <WeekScreen {...weekProps} />;
    const { date } = view;
    if (view.name === 'day') return <DayScreen {...weekProps} date={date} />;
    return (
      <DinnerScreen
        {...props}
        date={date}
        onChoose={(meal) => {
          change(chooseDinner(date, meal));
          open({ name: 'day', date });
        }}
      />
    );
  };
  return <NotSaved value={notSaved}>{screen()}</NotSaved>;
}

export function App(props: Props) {
  return (
    <ErrorBoundary reload={props.reload}>
      <Display {...props} />
    </ErrorBoundary>
  );
}
