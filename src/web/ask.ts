import type { Refusal } from '../shared/api.ts';

const TIMEOUT_MS = 10_000;
/** For what makes the hub ask a calendar's site first, which it gives 20 seconds. */
export const CALENDAR_TIMEOUT_MS = 30_000;

/** The hub answered, and would not do it. The message is for the person who asked. */
export class Refused extends Error {
  readonly status: number;
  readonly field: Refusal['field'];
  constructor(status: number, { message, field }: Refusal) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

/** Asks the hub for something. Fails with `Refused` if it says why not, or else another error. */
export async function ask<T>(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  body?: object,
  timeout = TIMEOUT_MS,
): Promise<T> {
  const response = await fetch(path, {
    method,
    cache: 'no-store',
    signal: AbortSignal.timeout(timeout),
    ...(body && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
  });
  if (response.ok) return (await response.json()) as T;
  if (response.status >= 400 && response.status < 500) {
    const refusal = (await response.json()) as Partial<Refusal>;
    if (refusal.message) throw new Refused(response.status, { ...refusal, message: refusal.message });
  }
  throw new Error(`The hub answered ${response.status}`);
}
