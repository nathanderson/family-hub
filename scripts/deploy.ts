/**
 * Puts what is in this folder on the frame, whichever branch it is on: `npm run deploy`.
 *
 * The hub runs from a copy in `live`, so work in this folder does not affect it. Each deploy makes a
 * new copy, and `live/current` points to the one in use. A new version is first tried on another
 * port with a copy of the data, while the hub goes on with the one it has.
 */
import { execFileSync, spawn } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import { join, resolve } from 'node:path';
import { backup, DatabaseSync } from 'node:sqlite';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { HUB, SCRIPT } from './make-service.ts';

const BACKUPS = 5;

/** The hub's service, as launchd runs it. */
export interface Service {
  /** Whether it is installed and runs what is in `live`. */
  runsLive: () => boolean;
  pid: () => number | null;
}

export interface Setup {
  root: string;
  service: Service;
  log: (text: string) => void;
  /** How long a version may take to answer, in milliseconds. */
  startTime?: number;
}

function run(command: string, args: string[], cwd: string): string {
  try {
    return execFileSync(command, args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      // The build tools are left out when this is "production".
      env: { ...process.env, NODE_ENV: undefined },
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch (error) {
    const { stdout = '', stderr = '' } = error as { stdout?: string; stderr?: string };
    const lines = `${stdout}${stderr}`.trim().split('\n').slice(-20).join('\n');
    throw new Error(`"${[command, ...args].join(' ')}" failed:\n${lines}`);
  }
}

/** Such as "add-chores 3a4100b, with uncommitted changes". */
function describe(root: string): string {
  const git = (...args: string[]) => run('git', args, root).trim();
  const branch = git('branch', '--show-current') || 'no branch';
  const edited = git('status', '--porcelain') ? ', with uncommitted changes' : '';
  return `${branch} ${git('rev-parse', '--short', 'HEAD')}${edited}`;
}

/** Copies what Git has or would add. Early versions do not ignore all of what is left out here. */
function copyFiles(root: string, version: string) {
  const out = ['live', 'data', 'config.json'].map((name) => `:!/${name}`);
  const options = ['-z', '--cached', '--others', '--exclude-standard'];
  const list = run('git', ['ls-files', ...options, '--', '.', ...out], root);
  for (const file of new Set(list.split('\0'))) {
    // A deleted file stays in the list until that is committed.
    if (file && existsSync(join(root, file))) cpSync(join(root, file), join(version, file));
  }
}

function dataVersion(file: string): number {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    return db.prepare('PRAGMA user_version').get()!.user_version as number;
  } finally {
    db.close();
  }
}

/** Safe while the hub is using the data. The copy is a single file. */
async function copyData(from: string, to: string) {
  const source = new DatabaseSync(from, { readOnly: true, timeout: 5_000 });
  try {
    await backup(source, to);
  } finally {
    source.close();
  }
  const copy = new DatabaseSync(to);
  try {
    copy.exec('PRAGMA journal_mode = DELETE');
  } finally {
    copy.close();
  }
}

const backupsIn = (root: string) => {
  const folder = join(root, 'data/backups');
  if (!existsSync(folder)) return [];
  const names = readdirSync(folder).filter((name) => /^before-.*\.db$/.test(name));
  return names.sort().map((name) => join(folder, name));
};

/** Keeps the last few copies, and the last one that each earlier format of the data has. */
function removeOldBackups(root: string) {
  const seen = new Set<number>();
  for (const [index, file] of backupsIn(root).reverse().entries()) {
    const format = dataVersion(file);
    if (index >= BACKUPS && seen.has(format)) rmSync(file);
    seen.add(format);
  }
}

async function answers(port: number): Promise<boolean> {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/health`, {
      signal: AbortSignal.timeout(3_000),
    });
    return response.ok && ((await response.json()) as { status?: string }).status === 'ok';
  } catch {
    return false;
  }
}

function freePort(): Promise<number> {
  return new Promise((done, fail) => {
    const server = createServer().on('error', fail);
    server.listen(0, () => {
      const { port } = server.address() as AddressInfo;
      server.close(() => done(port));
    });
  });
}

/** Starts a version with a copy of the data and another port. Throws with its reason if it fails. */
async function tryOut(version: string, root: string, config: object, startTime: number) {
  const port = await freePort();
  const settings = join(version, 'config.json');
  const data = join(version, 'data');
  // Closed to other accounts before the copy is in it, because it holds secret addresses.
  mkdirSync(data, { mode: 0o700 });
  if (existsSync(join(root, 'data/hub.db'))) {
    await copyData(join(root, 'data/hub.db'), join(data, 'hub.db'));
  }
  writeFileSync(settings, JSON.stringify({ ...config, port }), { mode: 0o600 });
  const child = spawn(process.execPath, ['src/server/main.ts'], {
    cwd: version,
    env: { ...process.env, HUB_CONFIG: undefined },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding('utf8').on('data', (text: string) => {
      output = (output + text).slice(-20_000);
    });
  }
  const ended = new Promise<void>((done) => child.once('close', () => done()));
  const hasEnded = () => child.exitCode !== null || child.signalCode !== null;
  try {
    const deadline = Date.now() + startTime;
    while (!(await answers(port))) {
      if (!hasEnded() && Date.now() < deadline) {
        await sleep(100);
        continue;
      }
      if (hasEnded()) await ended;
      // The hub's log is JSON, and why it stops is not.
      const reason = output.split('\n').filter((line) => line && !line.startsWith('{'));
      const older = /newer version/.test(output) && olderBackup(root);
      throw new Error(
        [
          hasEnded() ? 'It stopped:' : 'It did not answer in time.',
          ...reason.slice(-20),
          ...(older ? [`The last copy of the data from before it changed is ${older}`] : []),
        ].join('\n'),
      );
    }
  } finally {
    child.kill('SIGKILL');
    await ended;
    rmSync(settings);
    rmSync(data, { recursive: true });
  }
}

function olderBackup(root: string): string | undefined {
  const current = dataVersion(join(root, 'data/hub.db'));
  return backupsIn(root).findLast((file) => dataVersion(file) < current);
}

/** Replaces the link in one step, so the hub can start at any moment. */
function use(live: string, name: string) {
  rmSync(join(live, 'next'), { force: true });
  symlinkSync(name, join(live, 'next'));
  renameSync(join(live, 'next'), join(live, 'current'));
}

/** launchd starts the hub again when it stops, which needs no password. */
async function restart(service: Service, port: number, startTime: number): Promise<boolean> {
  const before = service.pid();
  if (before) process.kill(before, 'SIGTERM');
  const started = Date.now();
  let forced = false;
  while (Date.now() < started + startTime) {
    const pid = service.pid();
    if (pid && pid !== before && (await answers(port))) return true;
    if (before && pid === before && !forced && Date.now() > started + 10_000) {
      process.kill(before, 'SIGKILL');
      forced = true;
    }
    await sleep(200);
  }
  return false;
}

export async function deploy(setup: Setup) {
  const live = join(setup.root, 'live');
  mkdirSync(live, { recursive: true });
  // The system lets go of this lock however the process ends, so it can never be left behind.
  const lock = new DatabaseSync(join(live, 'lock'), { timeout: 0 });
  try {
    try {
      lock.exec('BEGIN EXCLUSIVE');
    } catch {
      throw new Error('Another deploy is still running.');
    }
    await deployAlone(setup, live);
  } finally {
    lock.close();
  }
}

async function deployAlone({ root, service, log, startTime = 45_000 }: Setup, live: string) {
  let config: { port?: number };
  try {
    config = JSON.parse(readFileSync(join(root, 'config.json'), 'utf8'));
  } catch (error) {
    // What JSON.parse says can quote the file, which holds secret addresses.
    const missing = (error as NodeJS.ErrnoException).code === 'ENOENT';
    throw new Error(missing ? 'There is no config.json.' : 'config.json is not valid JSON.');
  }
  const current = join(live, 'current');
  const previous = existsSync(current) ? readlinkSync(current) : null;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const version = join(live, stamp);
  const label = describe(root);
  const keepOnly = (...names: (string | null)[]) => {
    for (const name of readdirSync(live)) {
      if (/^\d{4}-/.test(name) && !names.includes(name)) {
        rmSync(join(live, name), { recursive: true, force: true });
      }
    }
  };

  log(`Building ${label}.`);
  keepOnly(previous);
  mkdirSync(version);
  try {
    copyFiles(root, version);
    const options = ['--ignore-scripts', '--engine-strict', '--prefer-offline'];
    run('npm', ['ci', ...options, '--no-audit', '--no-fund'], version);
    run('npm', ['run', 'build'], version);
    log('Trying it with a copy of the data.');
    await tryOut(version, root, config, startTime);
  } catch (error) {
    keepOnly(previous);
    throw new Error(`Nothing was changed on the frame. ${(error as Error).message}`);
  }
  writeFileSync(join(version, 'deployed'), `${label}\n`);
  mkdirSync(join(root, 'data/backups'), { recursive: true });
  symlinkSync('../../data', join(version, 'data'));
  symlinkSync('../../config.json', join(version, 'config.json'));

  let copy = '';
  if (existsSync(join(root, 'data/hub.db'))) {
    copy = join(root, 'data/backups', `before-${stamp}.db`);
    await copyData(join(root, 'data/hub.db'), copy);
    removeOldBackups(root);
  }

  use(live, stamp);
  if (!service.runsLive()) {
    log(`${label} is ready in live, but the hub's service does not run from there yet. Run "npm run service" and the install commands it prints.`);
    return;
  }
  const port = config.port ?? 8080;
  if (await restart(service, port, startTime)) {
    keepOnly(stamp, previous);
    log(`${label} is running. The frame loads it within two minutes, once nobody is using it.`);
    return;
  }
  if (!previous) throw new Error('The hub does not answer. See ~/Library/Logs/family-hub.log.');
  use(live, previous);
  const back = await restart(service, port, startTime);
  throw new Error(
    back
      ? 'It did not start, so the previous version is running again. See ~/Library/Logs/family-hub.log.'
      : `It did not start, and the previous version does not answer either. See ~/Library/Logs/family-hub.log. The data from before is in ${copy}`,
  );
}

/** What launchd says about the hub, or nothing if its service is not installed. */
function launchd(root: string): Service {
  const print = () => {
    try {
      return run('/bin/launchctl', ['print', `system/${HUB}`], root);
    } catch {
      return '';
    }
  };
  return {
    runsLive: () => print().includes(`\t${join(root, SCRIPT)}\n`),
    pid: () => Number(/^\tpid = (\d+)$/m.exec(print())?.[1]) || null,
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const root = resolve(import.meta.dirname, '..');
  try {
    await deploy({ root, service: launchd(root), log: console.log });
  } catch (error) {
    console.error((error as Error).message);
    process.exit(1);
  }
}
