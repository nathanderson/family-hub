import { execFileSync } from 'node:child_process';

/** The commit checked out in a folder, or null if it is not a Git repository. */
export function runningCommit(root: string): string | null {
  try {
    return execFileSync('git', ['rev-parse', '--verify', 'HEAD'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}
