export const REFRESH_MS = 10 * 60_000;
export const RETRY_MS = 60_000;

/**
 * Keeps the last value that was retrieved from one source. Reading it never causes a request, so
 * the number of open displays has no effect on the source.
 */
export class RefreshingCache<T> {
  latest: T | null = null;
  lastSuccess: Date | null = null;
  #timer: NodeJS.Timeout | undefined;
  #stopped = false;
  readonly #retrieve: () => Promise<T>;
  readonly #onError: (error: unknown) => void;

  constructor(retrieve: () => Promise<T>, onError: (error: unknown) => void) {
    this.#retrieve = retrieve;
    this.#onError = onError;
  }

  async start(): Promise<void> {
    let delay = REFRESH_MS;
    try {
      this.latest = await this.#retrieve();
      this.lastSuccess = new Date();
    } catch (error) {
      delay = RETRY_MS;
      this.#onError(error);
    }
    if (!this.#stopped) this.#timer = setTimeout(() => void this.start(), delay);
  }

  stop(): void {
    this.#stopped = true;
    clearTimeout(this.#timer);
  }
}
