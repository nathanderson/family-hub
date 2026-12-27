import { useCallback, useState } from 'react';
import { AboutScreen } from './AboutScreen.tsx';
import { DayScreen } from './DayScreen.tsx';
import { ErrorBoundary } from './ErrorBoundary.tsx';
import { Home } from './Home.tsx';
import { useHub, useNow } from './hub.ts';
import { useIdle } from './idle.ts';
import { localDate } from './local-time.ts';
import { FullScreenMessage } from './Message.tsx';
import type { PageInfo } from './reload.ts';
import type { View } from './Screen.tsx';
import { daysFrom } from './schedule.ts';
import { WeekScreen } from './WeekScreen.tsx';

interface Props {
  page: PageInfo;
  reload: () => void;
}

function Display({ page, reload }: Props) {
  const [view, setView] = useState<View>({ name: 'home' });
  const isIdle = useIdle(useCallback(() => setView({ name: 'home' }), []));
  const hub = useHub(page, reload, isIdle);
  const now = useNow();
  // Without the hub's settings the time zone is unknown, so no time is better than a wrong one.
  if (hub.status === 'starting') return null;
  if (hub.status === 'unreached') {
    return (
      <FullScreenMessage title="Can’t reach the hub">Trying again in a few seconds.</FullScreenMessage>
    );
  }
  const props = { state: hub.state, lastUpdate: hub.lastUpdate, now, onOpen: setView };
  if (view.name === 'home') return <Home {...props} />;
  if (view.name === 'about') return <AboutScreen {...props} />;
  // A day left open at midnight may no longer be one of the week's.
  const days = daysFrom(localDate(now, hub.state.settings.timeZone));
  return view.name === 'day' && days.includes(view.date) ? (
    <DayScreen {...props} date={view.date} />
  ) : (
    <WeekScreen {...props} />
  );
}

export function App(props: Props) {
  return (
    <ErrorBoundary reload={props.reload}>
      <Display {...props} />
    </ErrorBoundary>
  );
}
