/**
 * A small hub in a repository of its own, with a stand-in for GitHub's API and one for launchd, so
 * that the updater can be tested as a whole without the network or the real service.
 */
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Run } from '../../scripts/update-decisions.ts';
import { update, type Setup } from '../../scripts/updater.ts';

/** What a version of the small hub does. */
export interface Behavior {
  exits?: boolean;
  silent?: boolean;
  /** The version of the data it needs. */
  data?: number;
  /** A setting it does not start without. */
  needs?: string;
  buildFails?: boolean;
}

const HUB = `
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import 'part';
const behavior = JSON.parse(readFileSync('behavior.json', 'utf8'));
const config = JSON.parse(readFileSync('config.json', 'utf8'));
const stop = (message) => { console.error(message); process.exit(1); };
if (behavior.exits) stop('This version is broken.');
if (behavior.needs && !config[behavior.needs]) stop('"' + behavior.needs + '" is missing.');
const db = new DatabaseSync('data/hub.db', { timeout: 5000 });
const { user_version: version } = db.prepare('PRAGMA user_version').get();
const wanted = behavior.data ?? 1;
if (version > wanted) { db.close(); stop('The data is from a newer version.'); }
db.exec('PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS meal (name TEXT)');
if (version < wanted) db.exec("INSERT INTO meal VALUES ('from version " + wanted + "'); PRAGMA user_version = " + wanted);
const commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
readFileSync('dist/index.html');
const server = createServer((request, response) => {
  if (behavior.silent) return;
  response.end(JSON.stringify({ status: 'ok', commit }));
});
server.listen(config.port, '127.0.0.1');
process.on('SIGTERM', () => { db.close(); process.exit(0); });
`;

// Notes which commit the hub is running during the build.
const BUILD = `
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const behavior = JSON.parse(readFileSync('behavior.json', 'utf8'));
if (behavior.buildFails) throw new Error('This version cannot be built.');
const { port } = JSON.parse(readFileSync('../../config.json', 'utf8'));
const health = await (await fetch('http://127.0.0.1:' + port + '/api/health')).json();
mkdirSync('dist');
writeFileSync('dist/index.html', 'version ' + JSON.parse(readFileSync('package.json', 'utf8')).version);
writeFileSync('dist/during', health.commit);
`;

const git = (cwd: string, ...args: string[]) =>
  execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', ...args], {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();

async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  await new Promise((done) => server.close(done));
  return port;
}

export async function updatableHub() {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'hub-update-')));
  const github = join(folder, 'github.git');
  const work = join(folder, 'work');
  const root = join(folder, 'hub');
  const pidFile = join(folder, 'hub.pid');
  const hubLog = join(folder, 'hub.log');
  const port = await freePort();
  const runs: Run[] = [];
  let versions = 0;

  const write = (base: string, name: string, content: string) => {
    mkdirSync(dirname(join(base, name)), { recursive: true });
    writeFileSync(join(base, name), content);
  };

  /** Merges a version into `main` on GitHub. Its checks passed unless told otherwise. */
  function merge(
    behavior: Behavior = {},
    {
      checks = 'success' as string | null,
      engine = '>=24',
      files = {} as Record<string, string>,
      registry = '',
    } = {},
  ): string {
    versions += 1;
    const about = {
      name: 'small-hub',
      version: `1.0.${versions}`,
      type: 'module',
      engines: { node: engine },
      scripts: { build: 'node build.js' },
      dependencies: { part: 'file:part', ...(registry && { far: '1.0.0' }) },
    };
    const lock = {
      name: about.name,
      version: about.version,
      lockfileVersion: 3,
      requires: true,
      packages: {
        '': about,
        'node_modules/part': { resolved: 'part', link: true },
        part: { version: '1.0.0' },
        ...(registry && {
          'node_modules/far': { version: '1.0.0', resolved: `${registry}/far.tgz` },
        }),
      },
    };
    write(work, 'package.json', JSON.stringify(about));
    write(work, 'package-lock.json', JSON.stringify(lock));
    write(work, 'part/package.json', '{"name":"part","version":"1.0.0","main":"index.js"}');
    write(work, 'part/index.js', '');
    write(work, 'behavior.json', JSON.stringify(behavior));
    write(work, 'main.js', HUB);
    write(work, 'build.js', BUILD);
    write(work, '.gitignore', 'node_modules/\ndist/\nbuild/\n/config.json\n/data/\n');
    for (const [name, content] of Object.entries(files)) write(work, name, content);
    git(work, 'add', '-A');
    git(work, 'commit', '-q', '-m', `Version ${versions}`);
    git(work, 'push', '-q', 'origin', 'HEAD:main');
    const commit = git(work, 'rev-parse', 'HEAD');
    setChecks(commit, checks);
    return commit;
  }

  /** Null means that the checks are still running. */
  function setChecks(commit: string, conclusion: string | null) {
    runs.unshift({
      run_number: runs.length + 1,
      head_sha: commit,
      head_branch: 'main',
      event: 'push',
      status: conclusion ? 'completed' : 'in_progress',
      conclusion,
    });
  }

  const api = { status: 200, asked: 0 };
  const apiServer = createServer((_, response) => {
    api.asked += 1;
    response.statusCode = api.status;
    response.end(JSON.stringify({ workflow_runs: runs }));
  });
  await new Promise<void>((done) => apiServer.listen(0, '127.0.0.1', done));
  const checks = `http://127.0.0.1:${(apiServer.address() as AddressInfo).port}/runs`;

  mkdirSync(work);
  git(folder, 'init', '-q', '--bare', '-b', 'main', github);
  git(work, 'init', '-q', '-b', 'main');
  git(work, 'remote', 'add', 'origin', github);
  const first = merge();
  git(folder, 'clone', '-q', github, root);
  write(root, 'config.json', JSON.stringify({ port }));
  mkdirSync(join(root, 'data'));
  write(root, 'dist/index.html', 'version 1.0.1');
  write(root, 'node_modules/part/package.json', '{"name":"part","main":"index.js"}');
  write(root, 'node_modules/part/index.js', '// The first one');

  // Starts the hub again whenever it stops, as launchd does.
  let child: ChildProcess | undefined;
  let closed = false;
  let starts = 0;
  const start = () => {
    if (closed) return;
    starts += 1;
    child = spawn(process.execPath, ['--no-warnings', 'main.js'], { cwd: root });
    writeFileSync(pidFile, String(child.pid));
    for (const stream of [child.stdout!, child.stderr!]) {
      stream.on('data', (text: Buffer) => appendFileSync(hubLog, text));
    }
    child.on('exit', () => {
      writeFileSync(pidFile, '');
      setTimeout(start, 200);
    });
  };
  start();

  const running = async (): Promise<string | null> => {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/health`, {
        signal: AbortSignal.timeout(2_000),
      });
      return ((await response.json()) as { commit: string }).commit;
    } catch {
      return null;
    }
  };
  while ((await running()) !== first) await new Promise((done) => setTimeout(done, 50));

  const logged: string[] = [];
  let clock = Date.now();
  const setup: Setup = {
    root,
    checks,
    hubPid: hubPidFrom(pidFile),
    hubLog,
    outdatedServices: () => [],
    log: (text) => logged.push(text),
    now: () => clock,
    startTime: 10_000,
  };

  return {
    root,
    first,
    logged,
    setup,
    api,
    pidFile,
    merge,
    setChecks,
    running,
    starts: () => starts,
    /** What launchd does every minute. By default, enough time has passed to ask GitHub again. */
    update: (minutes = 2) => {
      clock += minutes * 60_000;
      return update(setup);
    },
    git: (...args: string[]) => git(root, ...args),
    disconnect: () => git(root, 'remote', 'set-url', 'origin', join(folder, 'nowhere.git')),
    connect: () => git(root, 'remote', 'set-url', 'origin', github),
    read: (name: string) => readFileSync(join(root, name), 'utf8'),
    has: (name: string) => existsSync(join(root, name)),
    write: (name: string, content: string) => write(root, name, content),
    meals: () => {
      const db = new DatabaseSync(join(root, 'data/hub.db'), { timeout: 5_000 });
      const names = db.prepare('SELECT name FROM meal').all().map(({ name }) => name as string);
      db.close();
      return names;
    },
    addMeal: (name: string) => {
      const db = new DatabaseSync(join(root, 'data/hub.db'), { timeout: 5_000 });
      db.prepare('INSERT INTO meal VALUES (?)').run(name);
      db.close();
    },
    close: async () => {
      closed = true;
      child?.kill('SIGKILL');
      await new Promise((done) => apiServer.close(done));
    },
  };
}

export const hubPidFrom = (pidFile: string) => async () =>
  Number(readFileSync(pidFile, 'utf8')) || null;
