import { execFileSync } from 'node:child_process';
import { hostname } from 'node:os';

/** The name other devices on the home network can use for this computer, ending in ".local". */
export function localName(): string {
  let name = '';
  try {
    // On a Mac, the host name can be something else, such as one given by the router.
    name = execFileSync('scutil', ['--get', 'LocalHostName'], { encoding: 'utf8' }).trim();
  } catch {
    // Not a Mac.
  }
  return `${name || hostname().split('.')[0]}.local`.toLowerCase();
}
