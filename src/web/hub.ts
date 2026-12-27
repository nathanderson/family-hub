import { useCallback, useEffect, useRef, useState } from 'react';
import type { HubState } from '../shared/api.ts';
import { ask, Refused } from './ask.ts';
import { shouldReload, type PageInfo } from './reload.ts';

const POLL_MS = 30_000;
const FIRST_POLL_RETRY_MS = 5_000;
const NOTICE_MS = 10_000;

export const fetchState = () => ask<HubState>('GET', '/api/state');

export type Hub =
  | { status: 'starting' }
  | { status: 'unreached' }
  | { status: 'ready'; state: HubState; lastUpdate: number };

/** Something changed by touch. The hub answers with its new state. */
export interface Change {
  method: 'PUT' | 'DELETE';
  path: string;
  body?: object;
  /** What the state will be, to show at once. */
  apply: (state: HubState) => HubState;
  /** What to say if the hub cannot save it. */
  failure: string;
}

/**
 * Keeps the latest state from the hub, and reloads the page when that is due and nobody is using
 * the display. Changes show at once, and go away again if the hub does not save them.
 */
export function useHub(page: PageInfo, reload: () => void, isIdle: () => boolean) {
  const [hub, setHub] = useState<Hub>({ status: 'starting' });
  /** Changes the hub has not confirmed yet. */
  const [waiting, setWaiting] = useState<Change[]>([]);
  const [notSaved, setNotSaved] = useState<string | null>(null);
  const start = useRef((_change: Change) => {});

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    let noticeTimer: ReturnType<typeof setTimeout>;
    let delay = FIRST_POLL_RETRY_MS;
    let latestPoll = 0;
    const queue: Change[] = [];

    const receive = (state: HubState) => setHub({ status: 'ready', state, lastUpdate: Date.now() });

    async function poll() {
      const id = ++latestPoll;
      // A change since this poll began makes its answer out of date.
      const isOver = () => stopped || id !== latestPoll;
      try {
        const state = await fetchState();
        if (isOver()) return;
        delay = POLL_MS;
        receive(state);
        const { version, settings } = state;
        // Asked in this order because shouldReload remembers that it has said yes.
        if (isIdle() && shouldReload(page, { version, timeZone: settings.timeZone }, Date.now())) {
          reload();
        }
      } catch {
        if (isOver()) return;
        // Whatever was last received stays on screen.
        setHub((last) => (last.status === 'ready' ? last : { status: 'unreached' }));
      }
      timer = setTimeout(poll, delay);
    }

    /** Sends changes one at a time, so that the last answer includes them all. */
    async function send() {
      latestPoll++;
      clearTimeout(timer);
      let failed = false;
      while (queue.length > 0) {
        const { method, path, body, failure } = queue[0]!;
        try {
          const state = await ask<HubState>(method, path, body);
          if (stopped) return;
          queue.shift();
          receive(state);
        } catch (error) {
          if (stopped) return;
          failed = true;
          const refused = error instanceof Refused;
          // If the hub cannot be reached, there is no use in trying the others.
          queue.splice(0, refused ? 1 : queue.length);
          setNotSaved(refused ? error.message : failure);
          clearTimeout(noticeTimer);
          noticeTimer = setTimeout(() => setNotSaved(null), NOTICE_MS);
        }
        setWaiting([...queue]);
      }
      // After a failure, find out at once what the hub does have.
      if (failed) void poll();
      else timer = setTimeout(poll, delay);
    }

    start.current = (change) => {
      queue.push(change);
      setWaiting([...queue]);
      setNotSaved(null);
      if (queue.length === 1) void send();
    };

    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
      clearTimeout(noticeTimer);
    };
  }, [page, reload, isIdle]);

  const change = useCallback((change: Change) => start.current(change), []);
  const shown: Hub =
    hub.status === 'ready'
      ? { ...hub, state: waiting.reduce((state, { apply }) => apply(state), hub.state) }
      : hub;
  return { hub: shown, change, notSaved };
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
