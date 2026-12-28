import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** What `npm run deploy` noted about this copy of the hub, or null if it runs from elsewhere. */
export function deployed(root: string): string | null {
  try {
    return readFileSync(join(root, 'deployed'), 'utf8').trim();
  } catch {
    return null;
  }
}
