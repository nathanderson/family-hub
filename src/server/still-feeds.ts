/** Feeds for tests that never ask the internet for anything. */
import type { FeedEvents } from './calendar-feed.ts';
import { FeedError } from './calendar-feed.ts';
import type { Feed, Feeds } from './calendar-feeds.ts';

export interface StillFeeds extends Feeds {
  /** What each address leads to. Any other does not answer. */
  readonly answers: Map<string, FeedEvents>;
  readonly retrieved: string[];
}

export const feedOf = (changes: Partial<FeedEvents> = {}): FeedEvents => ({
  name: null,
  occurrences: [],
  unreadable: 0,
  ...changes,
});

export function stillFeeds(answers: Record<string, FeedEvents> = {}): StillFeeds {
  const running = new Map<number, Feed>();
  const feeds: StillFeeds = {
    answers: new Map(Object.entries(answers)),
    retrieved: [],
    get: (id) => running.get(id),
    async retrieve(url) {
      feeds.retrieved.push(url);
      const answer = feeds.answers.get(url);
      if (!answer) throw new FeedError('no answer', 'the request failed (ENOTFOUND)');
      return answer;
    },
    start(id, url, first) {
      const latest = first ?? feeds.answers.get(url) ?? null;
      running.set(id, { latest, lastSuccess: latest && new Date() });
    },
    stop: (id) => void running.delete(id),
  };
  return feeds;
}
