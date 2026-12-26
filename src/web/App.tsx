import { Dashboard } from './Dashboard.tsx';
import { ErrorBoundary } from './ErrorBoundary.tsx';
import { useHub, useNow } from './hub.ts';
import { FullScreenMessage } from './Message.tsx';
import type { PageInfo } from './reload.ts';

interface Props {
  page: PageInfo;
  reload: () => void;
}

function Display({ page, reload }: Props) {
  const hub = useHub(page, reload);
  const now = useNow();
  // Without the hub's settings the time zone is unknown, so no time is better than a wrong one.
  if (hub.status === 'starting') return null;
  if (hub.status === 'unreached') {
    return (
      <FullScreenMessage title="Can’t reach the hub">Trying again in a few seconds.</FullScreenMessage>
    );
  }
  return <Dashboard state={hub.state} lastUpdate={hub.lastUpdate} now={now} />;
}

export function App(props: Props) {
  return (
    <ErrorBoundary reload={props.reload}>
      <Display {...props} />
    </ErrorBoundary>
  );
}
