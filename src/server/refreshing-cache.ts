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
  readonly #onValue: ((value: T) => void) | undefined;
  #first: T | undefined;

  /** With a first value, which has just been retrieved, the next request can wait. */
  constructor(
    retrieve: () => Promise<T>,
    onError: (error: unknown) => void,
    { first, onValue }: { first?: T | undefined; onValue?: (value: T) => void } = {},
  ) {
    this.#retrieve = retrieve;
    this.#onError = onError;
    this.#onValue = onValue;
    this.#first = first;
  }

  async start(): Promise<void> {
    let delay = REFRESH_MS;
    if (this.#first !== undefined) {
      this.#keep(this.#first);
      this.#first = undefined;
    } else {
      try {
        const value = await this.#retrieve();
        if (this.#stopped) return;
        this.#keep(value);
      } catch (error) {
        if (this.#stopped) return;
        delay = RETRY_MS;
        this.#onError(error);
      }
    }
    this.#timer = setTimeout(() => void this.start(), delay);
  }

  #keep(value: T): void {
    this.latest = value;
    this.lastSuccess = new Date();
    this.#onValue?.(value);
  }

  stop(): void {
    this.#stopped = true;
    clearTimeout(this.#timer);
  }
}
