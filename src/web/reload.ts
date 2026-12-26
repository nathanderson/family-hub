import { localDate, localHour } from './local-time.ts';

const RELOAD_HOUR = 3;
const VERSION_KEY = 'hub-reloaded-for-version';

/** The date of the most recent 3:00 AM. */
function nightOf(time: number, timeZone: string): string {
  const date = localDate(time, timeZone);
  if (localHour(time, timeZone) >= RELOAD_HOUR) return date;
  return new Date(Date.parse(date) - 24 * 60 * 60_000).toISOString().slice(0, 10);
}

export function nightlyReloadDue(loadedAt: number, now: number, timeZone: string): boolean {
  return nightOf(now, timeZone) > nightOf(loadedAt, timeZone);
}

/**
 * Remembers which version the page last reloaded for, so that a page which keeps reporting the
 * wrong version cannot reload forever. Returns false if it already has, or if the kiosk's browser
 * has no session storage to remember with; the nightly reload then picks up the new version.
 */
function firstReloadFor(version: string, storage: () => Storage): boolean {
  try {
    if (storage().getItem(VERSION_KEY) === version) return false;
    storage().setItem(VERSION_KEY, version);
    return storage().getItem(VERSION_KEY) === version;
  } catch {
    return false;
  }
}

export interface PageInfo {
  /** The version the page was served as, or null in development. */
  version: string | null;
  loadedAt: number;
}

/**
 * Whether to reload. Ask only just after the hub has answered: reloading while it is down would
 * swap a working dashboard for a browser error page that cannot recover.
 */
export function shouldReload(
  page: PageInfo,
  hub: { version: string; timeZone: string },
  now: number,
  storage: () => Storage = () => sessionStorage,
): boolean {
  if (nightlyReloadDue(page.loadedAt, now, hub.timeZone)) return true;
  if (page.version === null || page.version === hub.version) return false;
  return firstReloadFor(hub.version, storage);
}
