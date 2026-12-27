import { useCallback, useState } from 'react';
import { daysFrom } from '../shared/days.ts';
import { AboutScreen } from './AboutScreen.tsx';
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
  const isIdle = useIdle(useCallback(() => setView({ name: 'home' }), []));
  const { hub, change, notSaved } = useHub(page, reload, isIdle);
  const now = useNow();
  // Without the hub's settings the time zone is unknown, so no time is better than a wrong one.
  if (hub.status === 'starting') return null;
  if (hub.status === 'unreached') {
    return (
      <FullScreenMessage title="Can’t reach the hub">Trying again in a few seconds.</FullScreenMessage>
    );
  }
  const props = { state: hub.state, lastUpdate: hub.lastUpdate, now, onOpen: setView };
  const screen = () => {
    if (view.name === 'home') return <Home {...props} />;
    if (view.name === 'about') return <AboutScreen {...props} />;
    // A day left open at midnight may no longer be one of the week's.
    const days = daysFrom(localDate(now, hub.state.settings.timeZone));
    if (view.name === 'week' || !days.includes(view.date)) return <WeekScreen {...props} />;
    const { date } = view;
    if (view.name === 'day') return <DayScreen {...props} date={date} />;
    return (
      <DinnerScreen
        {...props}
        date={date}
        onChoose={(meal) => {
          change(chooseDinner(date, meal));
          setView({ name: 'day', date });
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
