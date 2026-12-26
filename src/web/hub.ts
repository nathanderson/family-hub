import { useEffect, useState } from 'react';
import type { HubState } from '../shared/api.ts';
import { shouldReload, type PageInfo } from './reload.ts';

const POLL_MS = 30_000;
const FIRST_POLL_RETRY_MS = 5_000;
const TIMEOUT_MS = 10_000;

export async function fetchState(): Promise<HubState> {
  const response = await fetch('/api/state', {
    cache: 'no-store',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`The hub answered ${response.status}`);
  return (await response.json()) as HubState;
}

export type Hub =
  | { status: 'starting' }
  | { status: 'unreached' }
  | { status: 'ready'; state: HubState; lastUpdate: number };

/**
 * Keeps the latest state from the hub, and reloads the page when that is due and nobody is using
 * the display.
 */
export function useHub(page: PageInfo, reload: () => void, isIdle: () => boolean): Hub {
  const [hub, setHub] = useState<Hub>({ status: 'starting' });

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    let delay = FIRST_POLL_RETRY_MS;

    async function poll() {
      try {
        const state = await fetchState();
        if (stopped) return;
        delay = POLL_MS;
        const now = Date.now();
        setHub({ status: 'ready', state, lastUpdate: now });
        const { version, settings } = state;
        // Asked in this order because shouldReload remembers that it has said yes.
        if (isIdle() && shouldReload(page, { version, timeZone: settings.timeZone }, now)) reload();
      } catch {
        // Whatever was last received stays on screen.
        if (!stopped) setHub((last) => (last.status === 'ready' ? last : { status: 'unreached' }));
      }
      if (!stopped) timer = setTimeout(poll, delay);
    }

    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [page, reload, isIdle]);

  return hub;
}

/** The current time, updated at the start of each second. */
export function useNow(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    // Realigning every second, instead of waiting for the next minute, means a correction to the
    // frame's clock shows at once.
    const tick = () => {
      setNow(Date.now());
      timer = setTimeout(tick, 1000 - (Date.now() % 1000));
    };
    tick();
    return () => clearTimeout(timer);
  }, []);
  return now;
}
