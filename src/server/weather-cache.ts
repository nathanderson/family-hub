import type { Weather } from '../shared/api.ts';

export const REFRESH_MS = 10 * 60_000;
export const RETRY_MS = 60_000;

/**
 * Keeps the last weather that was retrieved. Reading it never causes a request, so the number of
 * open displays has no effect on the weather source.
 */
export class WeatherCache {
  latest: Weather | null = null;
  #timer: NodeJS.Timeout | undefined;
  #stopped = false;
  readonly #retrieve: () => Promise<Weather>;
  readonly #onError: (error: unknown) => void;

  constructor(retrieve: () => Promise<Weather>, onError: (error: unknown) => void) {
    this.#retrieve = retrieve;
    this.#onError = onError;
  }

  async start(): Promise<void> {
    let delay = REFRESH_MS;
    try {
      this.latest = await this.#retrieve();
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
