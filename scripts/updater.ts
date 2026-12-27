/**
 * Installs new versions of the hub. The running hub's files are not touched until the new version
 * has been downloaded and built, and a version that does not run is replaced by the one before it.
 */
import { spawn } from 'node:child_process';
import {
  closeSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { backup, DatabaseSync } from 'node:sqlite';
import { setTimeout as sleep } from 'node:timers/promises';
import {
  choose,
  isConnectionProblem,
  mayAsk,
  paused,
  reasonIn,
  short,
  type Message,
  type Run,
} from './update-decisions.ts';

const SECOND = 1_000;
const MINUTE = 60 * SECOND;
const BACKUPS = 5;
/** Leaves time to bring the previous version back within a minute of stopping it. */
const START_TIME = 45 * SECOND;
/** One failed start can have a cause that passes. A version that stops this often is given up. */
const STARTS = 3;
/** What a version needs beside its own files. */
const BUILT = ['node_modules', 'dist'];

export interface Setup {
  /** The hub's folder. */
  root: string;
  /** Where GitHub lists the checks that ran. */
  checks: string;
  /** The hub's process ID, null while it has none, or undefined if its service is not loaded. */
  hubPid: () => Promise<number | null | undefined>;
  /** Where the hub writes its log. */
  hubLog: string;
  /** Names the installed services that are not as this version defines them. */
  outdatedServices: () => string[];
  log: (text: string) => void;
  now?: () => number;
  /** How long a new version may take to answer after the hub is stopped. */
  startTime?: number;
  buildTime?: number;
  /** Called after each step of the change-over, for tests that interrupt it. */
  afterStep?: (step: string) => void;
}

interface Change {
  from: string;
  to: string;
  /** The copy of the data from before, or null if there was none. */
  copy: string | null;
}

/** Kept between runs in `build/update.json`. */
interface State {
  askedAt?: number;
  said?: string;
  saidServices?: string;
  /** Present from before the first file is moved until the new version runs or the old one is back. */
  change?: Change;
}

/** Something at home or on the way to GitHub is unavailable, so the same version is tried again. */
class Unavailable extends Error {}

class CommandError extends Error {
  readonly output: string;
  readonly code: number | null;
  readonly timedOut: boolean;
  constructor(command: string, output: string, code: number | null, timedOut: boolean) {
    const lines = output.trim().split('\n').slice(-12).join('\n');
    super(`"${command}" ${timedOut ? 'took too long' : 'failed'}${lines && `:\n${lines}`}`);
    this.output = output;
    this.code = code;
    this.timedOut = timedOut;
  }
}

/** Runs a command and returns what it printed. It is ended, with all that it started, when time is up. */
export function run(command: string, args: string[], cwd: string, limit: number): Promise<string> {
  return new Promise((done, fail) => {
    const child = spawn(command, args, {
      cwd,
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        HOME: homedir(),
        ...process.env,
        // The build tools are left out when this is "production".
        NODE_ENV: undefined,
        GIT_TERMINAL_PROMPT: '0',
        LC_ALL: 'C',
      },
    });
    let output = '';
    let printed = '';
    let timedOut = false;
    child.stdout.setEncoding('utf8').on('data', (text: string) => {
      printed += text;
      output = (output + text).slice(-20_000);
    });
    child.stderr.setEncoding('utf8').on('data', (text: string) => {
      output = (output + text).slice(-20_000);
    });
    const timer = setTimeout(() => {
      timedOut = true;
      try {
        process.kill(-child.pid!, 'SIGKILL');
      } catch {
        // It ended just now.
      }
    }, limit);
    const name = [command, ...args].join(' ');
    child.on('error', (error) => {
      clearTimeout(timer);
      fail(new CommandError(name, error.message, null, false));
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) done(printed);
      else fail(new CommandError(name, output, code, timedOut));
    });
  });
}

const failedFile = (root: string) => join(root, 'build/failed-version');

/** Forgets the version that failed, so that the next run tries it again. Returns its commit. */
export function forgetFailed(root: string): string | null {
  const file = failedFile(root);
  const commit = readFailed(root);
  rmSync(file, { force: true });
  return commit;
}

function readFailed(root: string): string | null {
  try {
    return readFileSync(failedFile(root), 'utf8').trim() || null;
  } catch {
    return null;
  }
}

/** Survives a power cut: afterwards, the file has either its old content or the new one. */
function writeSafely(file: string, content: string) {
  const temporary = `${file}.new`;
  const handle = openSync(temporary, 'w');
  writeSync(handle, content);
  fsyncSync(handle);
  closeSync(handle);
  renameSync(temporary, file);
}

function dataVersion(file: string): number {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    return db.prepare('PRAGMA user_version').get()!.user_version as number;
  } finally {
    db.close();
  }
}

/** Uses SQLite's own copying, which is safe while a hub has either file open. */
async function copyData(from: string, to: string) {
  const db = new DatabaseSync(from, { readOnly: true, timeout: 5 * SECOND });
  try {
    await backup(db, to);
  } finally {
    db.close();
  }
}

/** Makes a copy that is a single file, without the ones SQLite keeps beside a database in use. */
async function saveCopy(from: string, to: string) {
  await copyData(from, to);
  const db = new DatabaseSync(to);
  try {
    db.exec('PRAGMA journal_mode = DELETE');
  } finally {
    db.close();
  }
}

/** Looks for a new version once. Returns false if another run is still busy. */
export async function update(setup: Setup): Promise<boolean> {
  mkdirSync(join(setup.root, 'build'), { recursive: true });
  // The system lets go of this lock however the process ends, so it can never be left behind.
  const lock = new DatabaseSync(join(setup.root, 'build/update.lock'), { timeout: 0 });
  try {
    lock.exec('BEGIN EXCLUSIVE');
  } catch {
    lock.close();
    return false;
  }
  try {
    await new Updater(setup).run();
  } finally {
    lock.close();
  }
  return true;
}

class Updater {
  private readonly setup: Setup;
  private readonly root: string;
  private readonly next: string;
  private readonly previous: string;
  private readonly data: string;
  private readonly state: State;

  constructor(setup: Setup) {
    this.setup = setup;
    this.root = setup.root;
    this.next = join(this.root, 'build/next');
    this.previous = join(this.root, 'build/previous');
    this.data = join(this.root, 'data/hub.db');
    this.state = this.readState();
  }

  async run() {
    try {
      if (this.state.change) await this.recover(this.state.change);
      this.say(await this.look());
    } catch (error) {
      const text = (error as Error).message;
      this.say({ kind: `problem ${text}`, text: `Updating did not work. ${text}` });
    }
  }

  /** Goes as far as it can, and returns what there is to say, if anything. */
  private async look(): Promise<Message | null | 'as before'> {
    this.reportServices();
    const pause = await this.pause();
    if (pause) return pause;

    let newest: string;
    try {
      const answer = await this.git(MINUTE, 'ls-remote', 'origin', 'refs/heads/main');
      newest = answer.split('\t')[0]!;
      if (!newest) throw new Error('It has no branch "main".');
    } catch (error) {
      return offline(error);
    }
    const installed = await this.commit();
    if (newest === installed) return null;
    const failed = readFailed(this.root);
    if (newest === failed) return 'as before';
    if (!mayAsk(this.state.askedAt, this.now())) return 'as before';
    this.save({ askedAt: this.now() });

    try {
      await this.git(5 * MINUTE, 'fetch', '--quiet', '--no-tags', 'origin', 'main');
    } catch (error) {
      return offline(error);
    }
    if (!(await this.isAncestor(installed, newest))) {
      return {
        kind: `diverged ${newest}`,
        text: `Version ${short(newest)} does not follow from ${short(installed)}, which is installed here, so it has to be installed by hand.`,
      };
    }
    const newer = await this.git(MINUTE, 'rev-list', '--topo-order', `${installed}..${newest}`);
    let runs: Run[];
    try {
      runs = await this.askForRuns();
    } catch (error) {
      return offline(error);
    }
    const choice = choose(newer.trim().split('\n'), runs, failed);
    if ('wait' in choice) return choice.wait;
    return this.install(installed, choice.install);
  }

  private async pause(): Promise<Message | null> {
    const hubLoaded = (await this.setup.hubPid()) !== undefined;
    const branch = await this.git(MINUTE, 'symbolic-ref', '--quiet', '--short', 'HEAD').then(
      (name) => name.trim(),
      (error: CommandError) => {
        if (error.code === 1) return null;
        throw error;
      },
    );
    const edited = await this.git(MINUTE, 'diff', '--name-only', 'HEAD');
    return paused({ hubLoaded, branch, edited: edited.split('\n').filter(Boolean) });
  }

  private async askForRuns(): Promise<Run[]> {
    const response = await fetch(this.setup.checks, {
      headers: { accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(30 * SECOND),
    });
    if (!response.ok) throw new Error(`Its API answered with status ${response.status}.`);
    const { workflow_runs: runs } = (await response.json()) as { workflow_runs?: Run[] };
    if (!Array.isArray(runs)) throw new Error('Its API answered with something unexpected.');
    return runs;
  }

  private async install(from: string, to: string): Promise<Message | null> {
    this.log(`Preparing version ${short(to)}.`);
    try {
      await this.prepare(to);
      // That took minutes, in which the folder can have changed.
      const pause = await this.pause();
      if (pause) return pause;
      if ((await this.commit()) !== from) return null;
      await this.changeOver(from, to);
    } catch (error) {
      if (error instanceof Unavailable) return offline(error);
      const { message } = error as Error;
      // Noted first, so that a version that fails is not tried again after an interruption either.
      writeSafely(failedFile(this.root), `${to}\n`);
      const { change } = this.state;
      this.log(
        `Version ${short(to)} could not be ${change ? 'started' : 'prepared'}. ${message}\nIt is not tried again by itself. The next version is installed as usual. If the cause was on this Mac, correct it and run: node scripts/update.ts --retry`,
      );
      if (change) await this.goBack(change);
      return null;
    } finally {
      await this.removeNext();
    }
    rmSync(this.previous, { recursive: true, force: true });
    this.log(`Version ${short(to)} is running.`);
    return null;
  }

  private async prepare(commit: string) {
    await this.removeNext();
    await this.git(5 * MINUTE, 'worktree', 'add', '--quiet', '--detach', this.next, commit);
    try {
      // Without install scripts, a package cannot run anything yet. With a strict engine, a version
      // that needs a newer Node.js fails here and not when it is started.
      const args = ['ci', '--ignore-scripts', '--engine-strict', '--no-audit', '--no-fund'];
      await run('npm', args, this.next, 10 * MINUTE);
    } catch (error) {
      if (error instanceof CommandError && (error.timedOut || isConnectionProblem(error.output))) {
        throw new Unavailable(error.message);
      }
      throw error;
    }
    await run('npm', ['run', 'build'], this.next, this.setup.buildTime ?? 5 * MINUTE);
    if (!existsSync(join(this.next, 'dist'))) throw new Error('The build made no "dist" folder.');
  }

  private async changeOver(from: string, to: string) {
    rmSync(this.previous, { recursive: true, force: true });
    mkdirSync(this.previous);
    const copy = await this.copyBefore(to);
    this.save({ change: { from, to, copy } });
    this.step('noted');
    for (const name of BUILT) {
      if (!existsSync(join(this.next, name))) continue;
      if (existsSync(join(this.root, name))) {
        renameSync(join(this.root, name), join(this.previous, name));
        this.step(`moved the old ${name}`);
      }
      renameSync(join(this.next, name), join(this.root, name));
      this.step(`moved the new ${name}`);
    }
    await this.git(MINUTE, 'merge', '--quiet', '--ff-only', to);
    this.step('switched');
    const logged = existsSync(this.setup.hubLog) ? statSync(this.setup.hubLog).size : 0;
    await this.restart(to, () => {
      const text = existsSync(this.setup.hubLog)
        ? readFileSync(this.setup.hubLog).subarray(logged).toString()
        : '';
      const reason = reasonIn(text);
      return reason ? `The hub's log says:\n${reason}` : '';
    });
    this.step('started');
    this.save({ change: undefined });
  }

  /** Finishes what an earlier run began, for example before a power cut. */
  private async recover(change: Change) {
    // The hub reads its commit when it starts, and switching to it is the last step before that.
    if ((await this.runningCommit()) === change.to) {
      this.save({ change: undefined });
      this.log(`Version ${short(change.to)} is running, though its installation was interrupted.`);
    } else {
      this.log(`Installing version ${short(change.to)} was interrupted.`);
      const lock = resolve(
        this.root,
        (await this.git(MINUTE, 'rev-parse', '--git-path', 'index.lock')).trim(),
      );
      // Git leaves this behind when the power goes. A recent one can belong to a running command.
      if (existsSync(lock) && Date.now() - statSync(lock).mtimeMs > MINUTE) rmSync(lock);
      await this.goBack(change);
    }
    await this.removeNext();
  }

  /** Each part can be repeated, in case this is interrupted too. */
  private async goBack(change: Change) {
    for (const name of BUILT) {
      if (!existsSync(join(this.previous, name))) continue;
      const replaced = join(this.root, 'build/replaced');
      rmSync(replaced, { recursive: true, force: true });
      if (existsSync(join(this.root, name))) renameSync(join(this.root, name), replaced);
      renameSync(join(this.previous, name), join(this.root, name));
      rmSync(replaced, { recursive: true, force: true });
    }
    // There were no edits when this began, but someone can have made one since.
    const edits = await this.git(MINUTE, 'diff', '--binary', 'HEAD');
    if (edits) {
      const file = join(this.root, 'build', `edits-${this.stamp()}.patch`);
      writeSafely(file, edits);
      this.log(`Files that differed were put back. The differences are in ${file}`);
    }
    await this.git(MINUTE, 'reset', '--quiet', '--hard', change.from);
    await this.stopHub();
    await this.restoreData(change);
    try {
      await this.waitFor(change.from);
      this.log(`Version ${short(change.from)} is running again.`);
    } catch {
      this.log(`Version ${short(change.from)} is back in place, but the hub does not answer. Its log is ${this.setup.hubLog}`);
    }
    this.save({ change: undefined });
    rmSync(this.previous, { recursive: true, force: true });
  }

  private async copyBefore(commit: string): Promise<string | null> {
    if (!existsSync(this.data)) return null;
    const folder = join(this.root, 'data/backups');
    mkdirSync(folder, { recursive: true });
    const copy = join(folder, `before-${this.stamp()}-${short(commit)}.db`);
    await saveCopy(this.data, copy);
    const copies = readdirSync(folder).filter((name) => /^before-.*\.db$/.test(name));
    for (const name of copies.sort().slice(0, -BACKUPS)) rmSync(join(folder, name));
    return copy;
  }

  /** The previous version refuses data that a newer one has changed, so it gets its own back. */
  private async restoreData({ to, copy }: Change) {
    if (!copy || !existsSync(this.data) || dataVersion(this.data) <= dataVersion(copy)) return;
    const replaced = join(
      this.root,
      'data/backups',
      `replaced-${this.stamp()}-${short(to)}.db`,
    );
    await saveCopy(this.data, replaced);
    // The hub tries to start all the while, so the file is written over and never missing.
    for (let attempt = 1; ; attempt++) {
      try {
        await copyData(copy, this.data);
        break;
      } catch (error) {
        if (attempt === 20) throw error;
        await sleep(SECOND / 2);
      }
    }
    this.log(`The data is as it was before the update. What it was replaced by is in ${replaced}`);
  }

  private async restart(commit: string, explain: () => string) {
    const deadline = Date.now() + (this.setup.startTime ?? START_TIME);
    await this.stopHub();
    try {
      await this.waitFor(commit, deadline, STARTS);
    } catch (error) {
      throw new Error(`${(error as Error).message} ${explain()}`.trim());
    }
  }

  /** launchd starts the hub again by itself. */
  private async stopHub() {
    const pid = await this.setup.hubPid();
    if (!pid) return;
    const isGone = async (limit: number) => {
      for (const end = Date.now() + limit; Date.now() < end; await sleep(200)) {
        if ((await this.setup.hubPid()) !== pid) return true;
      }
      return false;
    };
    kill(pid, 'SIGTERM');
    if (await isGone(15 * SECOND)) return;
    kill(pid, 'SIGKILL');
    if (!(await isGone(5 * SECOND))) throw new Error('The hub could not be stopped.');
  }

  private async waitFor(
    commit: string,
    deadline = Date.now() + (this.setup.startTime ?? START_TIME),
    starts = Infinity,
  ) {
    const seen = new Set<number>();
    while ((await this.runningCommit()) !== commit) {
      const pid = await this.setup.hubPid();
      if (pid) seen.add(pid);
      if (seen.size > starts) throw new Error('It keeps stopping.');
      if (Date.now() > deadline) throw new Error('It did not answer in time.');
      await sleep(SECOND / 4);
    }
  }

  /** The commit that the hub says it is running, or null if it does not answer. */
  private async runningCommit(): Promise<string | null> {
    try {
      const response = await fetch(`http://127.0.0.1:${this.port()}/api/health`, {
        signal: AbortSignal.timeout(3 * SECOND),
      });
      const health = (await response.json()) as { status?: string; commit?: string };
      return response.ok && health.status === 'ok' ? (health.commit ?? null) : null;
    } catch {
      return null;
    }
  }

  private port(): number {
    try {
      return JSON.parse(readFileSync(join(this.root, 'config.json'), 'utf8')).port ?? 8080;
    } catch {
      // The hub cannot start with such a file either, and says why.
      return 8080;
    }
  }

  private async removeNext() {
    rmSync(this.next, { recursive: true, force: true });
    await this.git(MINUTE, 'worktree', 'prune');
  }

  private reportServices() {
    const outdated = this.setup.outdatedServices().join(' and ');
    if (outdated === (this.state.saidServices ?? '')) return;
    if (outdated) {
      this.log(`The installed definition of ${outdated} is out of date. Run "npm run service" and repeat the install commands it prints.`);
    }
    this.save({ saidServices: outdated });
  }

  private git = (limit: number, ...args: string[]) => run('git', args, this.root, limit);

  private commit = async () => (await this.git(MINUTE, 'rev-parse', 'HEAD')).trim();

  private isAncestor(older: string, newer: string): Promise<boolean> {
    return this.git(MINUTE, 'merge-base', '--is-ancestor', older, newer).then(
      () => true,
      (error: CommandError) => {
        if (error.code === 1) return false;
        throw error;
      },
    );
  }

  private readState(): State {
    try {
      return JSON.parse(readFileSync(join(this.root, 'build/update.json'), 'utf8')) as State;
    } catch {
      return {};
    }
  }

  private save(change: Partial<State>) {
    Object.assign(this.state, change);
    writeSafely(join(this.root, 'build/update.json'), JSON.stringify(this.state));
  }

  /** Logs a message unless it was the last one, because this runs every minute. */
  private say(message: Message | null | 'as before') {
    if (message === 'as before' || message?.kind === this.state.said) return;
    if (message) this.log(message.text);
    this.save({ said: message?.kind });
  }

  private log(text: string) {
    this.setup.log(text);
  }

  private step(name: string) {
    this.setup.afterStep?.(name);
  }

  private now = () => (this.setup.now ?? Date.now)();

  /** For names of files, in the order in which they are made. */
  private stamp = () => new Date().toISOString().replace(/[:.]/g, '-');
}

function kill(pid: number, signal: NodeJS.Signals) {
  try {
    process.kill(pid, signal);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error;
  }
}

const offline = (error: unknown): Message => ({
  kind: 'offline',
  text: `GitHub or the packages could not be reached, so looking for updates goes on later. ${(error as Error).message}`,
});
