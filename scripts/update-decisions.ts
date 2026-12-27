/** What the updater decides, as functions of what it has found out. */

/** Something for the log. The same kind is logged once, until something else happens. */
export interface Message {
  kind: string;
  text: string;
}

export const short = (commit: string) => commit.slice(0, 7);

/** GitHub allows 60 questions an hour without an account. This uses half of them. */
export const ASK_EVERY = 2 * 60_000;

export const mayAsk = (askedAt: number | undefined, now: number) =>
  // A clock that was set back must not stop updates.
  askedAt === undefined || now - askedAt >= ASK_EVERY || now < askedAt;

/** Why nothing may be installed at the moment, or null. */
export function paused(folder: {
  hubLoaded: boolean;
  /** Null when a single commit is checked out. */
  branch: string | null;
  edited: string[];
}): Message | null {
  if (!folder.hubLoaded) {
    return {
      kind: 'not loaded',
      text: 'Updates are paused, because the hub’s service is not installed or was stopped.',
    };
  }
  if (folder.branch !== 'main') {
    const where = folder.branch ? `on "${folder.branch}"` : 'at an earlier commit';
    return {
      kind: `branch ${folder.branch}`,
      text: `Updates are paused, because this folder is ${where}. "git switch main" resumes them.`,
    };
  }
  if (folder.edited.length > 0) {
    return {
      kind: `edited ${folder.edited.join()}`,
      text: `Updates are paused, because files here were edited: ${folder.edited.join(', ')}. "git restore FILE" undoes the edits to a file and resumes them.`,
    };
  }
  return null;
}

/** One time that GitHub ran the checks, as its API describes it. */
export interface Run {
  run_number: number;
  head_sha: string;
  head_branch: string;
  event: string;
  status: string;
  conclusion: string | null;
}

/**
 * Finds the newest version whose checks passed. The newest of all may still be waiting for its
 * checks, or have failed them, and must not keep an earlier one from being installed.
 */
export function choose(
  /** What `main` has that is not installed, newest first. */
  candidates: string[],
  runs: Run[],
  failed: string | null,
): { install: string } | { wait: Message } {
  const latest = (commit: string) =>
    runs
      .filter(
        ({ head_sha, head_branch, event }) =>
          head_sha === commit && head_branch === 'main' && event === 'push',
      )
      .sort((a, b) => b.run_number - a.run_number)[0];
  for (const commit of candidates) {
    // Whatever is older than a version that failed here has been passed over.
    if (commit === failed) break;
    const run = latest(commit);
    if (run?.status === 'completed' && run.conclusion === 'success') return { install: commit };
  }
  const newest = candidates[0]!;
  return latest(newest)?.status === 'completed'
    ? {
        wait: {
          kind: `checks failed ${newest}`,
          text: `Version ${short(newest)} did not pass its checks on GitHub, and is not installed.`,
        },
      }
    : {
        wait: {
          kind: `waiting ${newest}`,
          text: `Version ${short(newest)} is waiting for its checks on GitHub.`,
        },
      };
}

/** Whether a command failed because of the connection, which is no fault of the version. */
export const isConnectionProblem = (output: string) =>
  /\b(ENOTFOUND|EAI_AGAIN|EAI_FAIL|ECONNRESET|ECONNREFUSED|ECONNABORTED|ETIMEDOUT|ENETUNREACH|ENETDOWN|EHOSTUNREACH|EHOSTDOWN|ERR_SOCKET_TIMEOUT)\b|npm error network|socket hang up/i.test(
    output,
  );

/**
 * Reads the hub's process ID from `launchctl print`. Undefined means that this is not about the
 * hub's service, and null that the service has no process at the moment.
 */
export function servicePid(output: string, label: string): number | null | undefined {
  if (output.split('\n', 1)[0]?.trim() !== `system/${label} = {`) return undefined;
  // The service's own properties are indented once. Those of other things in it are deeper.
  const pid = /^\tpid = (\d+)$/m.exec(output)?.[1];
  return pid ? Number(pid) : null;
}

/** Where GitHub's API lists the checks of the repository at this address, or null. */
export function checksUrl(remote: string): string | null {
  const name = /github\.com[:/]([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/.exec(remote.trim())?.[1];
  return name
    ? `https://api.github.com/repos/${name}/actions/workflows/checks.yml/runs?branch=main&event=push&per_page=100`
    : null;
}

/** The hub's own explanation, from what it logged since it was restarted. */
export function reasonIn(log: string): string {
  const lines = [...new Set(log.split('\n').filter((line) => line.trim()))];
  // Problems that the household can fix are written as plain text, and the rest as JSON.
  const plain = lines.filter((line) => !line.startsWith('{'));
  return (plain.length > 0 ? plain : lines).slice(-12).join('\n').slice(-2_000);
}
