import { fetchOccurrences, type FeedEvents } from './calendar-feed.ts';
import { RefreshingCache } from './refreshing-cache.ts';

/** What was last retrieved from one calendar. */
export interface Feed {
  readonly latest: FeedEvents | null;
  readonly lastSuccess: Date | null;
}

/** The calendars that the hub is reading, by the ids they have in the store. */
export interface Feeds {
  get(id: number): Feed | undefined;
  /** Reads an address once. What it fails with never holds the address. */
  retrieve(url: string): Promise<FeedEvents>;
  /** Keeps reading an address, in place of any that the calendar had. */
  start(id: number, url: string, first?: FeedEvents): void;
  stop(id: number): void;
}

interface Options {
  timeZone: string;
  /** Asked whenever something is logged, because calendars can be renamed. */
  nameOf: (id: number) => string | undefined;
  warn: (message: string) => void;
  fetcher?: typeof fetch;
}

export class CalendarFeeds implements Feeds {
  readonly #caches = new Map<number, RefreshingCache<FeedEvents>>();
  readonly #options: Options;

  constructor(options: Options) {
    this.#options = options;
  }

  get(id: number): Feed | undefined {
    return this.#caches.get(id);
  }

  retrieve(url: string): Promise<FeedEvents> {
    return fetchOccurrences(url, this.#options.timeZone, this.#options.fetcher);
  }

  start(id: number, url: string, first?: FeedEvents): void {
    this.stop(id);
    const { nameOf, warn } = this.#options;
    let reported = 0;
    const report = ({ unreadable }: FeedEvents) => {
      if (unreadable !== reported) {
        warn(`Calendar "${nameOf(id)}" has ${unreadable} events that could not be read`);
      }
      reported = unreadable;
    };
    const cache = new RefreshingCache(
      () => this.retrieve(url),
      (error) => warn(`Calendar "${nameOf(id)}" could not be retrieved: ${(error as Error).message}`),
      { first, onValue: report },
    );
    this.#caches.set(id, cache);
    void cache.start();
  }

  stop(id: number): void {
    this.#caches.get(id)?.stop();
    this.#caches.delete(id);
  }

  stopAll(): void {
    for (const id of [...this.#caches.keys()]) this.stop(id);
  }
}
