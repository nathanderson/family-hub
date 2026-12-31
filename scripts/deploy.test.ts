import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, expect, test, vi } from 'vitest';
import { deploy, type Service } from './deploy.ts';

vi.setConfig({ testTimeout: 60_000 });

/** A small hub that keeps data and settings where the real one does. */
const HUB = `
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
const root = join(import.meta.dirname, '../..');
const read = (file) => JSON.parse(readFileSync(join(root, file), 'utf8'));
const { port, live } = read('config.json');
const { format, exits, failsWhenLive } = read('behavior.json');
const stop = (message) => { console.error(message); process.exit(1); };
if (port !== live && statSync(join(root, 'data')).mode & 0o77) stop('Others can read the copy.');
if (exits) stop('This version is broken.');
if (failsWhenLive && port === live) stop('Only the real one fails.');
const db = new DatabaseSync(join(root, 'data/hub.db'), { timeout: 5000 });
const { user_version: found } = db.prepare('PRAGMA user_version').get();
if (found > format) stop('The data is from a newer version of the hub.');
db.exec('PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS start (port); PRAGMA user_version = ' + format);
db.prepare('INSERT INTO start VALUES (?)').run(port);
const page = readFileSync(join(root, 'dist/index.html'), 'utf8');
const deployed = existsSync(join(root, 'deployed')) ? readFileSync(join(root, 'deployed'), 'utf8').trim() : null;
createServer((_, response) => response.end(JSON.stringify({ status: 'ok', page, deployed }))).listen(port);
process.on('SIGTERM', () => process.exit(0));
`;
const BUILD = `
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
if (JSON.parse(readFileSync('behavior.json', 'utf8')).buildFails) throw new Error('Cannot be built.');
mkdirSync('dist');
writeFileSync('dist/index.html', readFileSync('page.txt'));
`;

const stops: (() => void)[] = [];
afterEach(() => {
  for (const stop of stops.splice(0)) stop();
});

function freePort(): Promise<number> {
  return new Promise((done) => {
    const server = createServer().listen(0, () => {
      const { port } = server.address() as AddressInfo;
      server.close(() => done(port));
    });
  });
}

async function setUp() {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'hub-deploy-')));
  const port = await freePort();
  const write = (file: string, content: string | object) =>
    writeFileSync(join(root, file), typeof content === 'string' ? content : JSON.stringify(content));
  const git = (...args: string[]) =>
    execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@example.com', ...args], {
      cwd: root,
      stdio: 'ignore',
    });
  mkdirSync(join(root, 'src/server'), { recursive: true });
  write('src/server/main.ts', HUB);
  write('build.mjs', BUILD);
  write('package.json', { name: 'hub', version: '1.0.0', type: 'module', scripts: { build: 'node build.mjs' } });
  write('package-lock.json', { name: 'hub', version: '1.0.0', lockfileVersion: 3, packages: { '': { name: 'hub', version: '1.0.0' } } });
  write('.gitignore', '/live/\n/data/\n/config.json\nnode_modules/\ndist/\n');
  write('behavior.json', { format: 1 });
  write('page.txt', 'first');
  write('config.json', { port, live: port, url: 'https://secret.example' });
  git('init', '-q', '-b', 'main');
  git('add', '.');
  git('commit', '-q', '-m', 'First');

  // Stands in for launchd, which starts the hub again whenever it stops.
  let child: ChildProcess | undefined;
  let installed = false;
  const start = () => {
    child = spawn(process.execPath, [join(root, 'live/current/src/server/main.ts')], { stdio: 'ignore' });
    child.once('exit', () => installed && setTimeout(start, 50));
  };
  stops.push(() => {
    installed = false;
    child?.kill('SIGKILL');
  });
  const service: Service = {
    runsLive: () => installed,
    pid: () => (child && child.exitCode === null && child.signalCode === null ? child.pid! : null),
  };
  const said: string[] = [];
  const run = () => deploy({ root, service, log: (text) => said.push(text), startTime: 4_000 });
  const health = async () => (await (await fetch(`http://127.0.0.1:${port}`)).json()) as Record<string, string>;
  const install = async () => {
    installed = true;
    start();
    await vi.waitFor(health, 5_000);
  };
  const starts = () => {
    const db = new DatabaseSync(join(root, 'data/hub.db'), { readOnly: true });
    const rows = db.prepare('SELECT port FROM start').all().map((row) => row.port);
    db.close();
    return rows;
  };
  const versions = () => readdirSync(join(root, 'live')).filter((name) => /^\d/.test(name));
  const backups = () => readdirSync(join(root, 'data/backups')).sort();
  return { root, port, write, git, run, health, install, starts, versions, backups, said, service };
}

test('deploys any branch, also with uncommitted changes, and leaves the hub alone in between', async () => {
  const hub = await setUp();
  await hub.run();
  expect(hub.said.at(-1)).toContain('npm run service');
  await hub.install();
  expect(await hub.health()).toMatchObject({ page: 'first', deployed: expect.stringMatching(/^main \w{7}$/) });

  hub.git('switch', '-q', '-c', 'chores');
  hub.write('page.txt', 'second');
  hub.write('new.txt', 'not added yet');
  rmSync(join(hub.root, 'build.mjs'));
  expect((await hub.health()).page).toBe('first');
  hub.write('build.mjs', BUILD);
  await hub.run();
  expect(await hub.health()).toMatchObject({
    page: 'second',
    deployed: expect.stringMatching(/^chores \w{7}, with uncommitted changes$/),
  });
  expect(existsSync(join(hub.root, 'live/current/new.txt'))).toBe(true);

  await hub.run();
  // The one before stays, to go back to.
  expect(hub.versions()).toHaveLength(2);
  expect(hub.backups()).toHaveLength(2);
  // The versions that were tried used a copy of the data.
  expect(new Set(hub.starts())).toEqual(new Set([hub.port]));
  expect(JSON.parse(readFileSync(join(hub.root, 'config.json'), 'utf8')).port).toBe(hub.port);
});

test('keeps the hub running when a version cannot be built or does not start', async () => {
  const hub = await setUp();
  await hub.run();
  await hub.install();
  const pid = hub.service.pid();
  hub.write('behavior.json', { format: 2, buildFails: true });
  await expect(hub.run()).rejects.toThrow(/Nothing was changed[^]*Cannot be built/);
  hub.write('behavior.json', { format: 2, exits: true });
  await expect(hub.run()).rejects.toThrow(/Nothing was changed[^]*This version is broken/);
  expect(hub.service.pid()).toBe(pid);
  expect(hub.versions()).toHaveLength(1);
  hub.write('config.json', '{ "url": "https://secret.example"');
  await expect(hub.run()).rejects.toThrow(/^config.json is not valid JSON.$/);
});

test('names the copy to go back to when the data is from a newer version', async () => {
  const hub = await setUp();
  await hub.run();
  await hub.install();
  hub.write('behavior.json', { format: 2 });
  await hub.run();
  const [older] = hub.backups();
  for (let deploys = 0; deploys < 6; deploys++) await hub.run();
  // Five, and the last one in the earlier format.
  expect(hub.backups()).toHaveLength(6);
  expect(hub.backups()[0]).toBe(older);

  hub.write('behavior.json', { format: 1 });
  await expect(hub.run()).rejects.toThrow(older);
  expect((await hub.health()).status).toBe('ok');
});

test('puts the previous version back if the new one fails after all', async () => {
  const hub = await setUp();
  await hub.run();
  await hub.install();
  hub.write('page.txt', 'second');
  hub.write('behavior.json', { format: 1, failsWhenLive: true });
  await expect(hub.run()).rejects.toThrow('the previous version is running again');
  expect((await hub.health()).page).toBe('first');
});

test('does not run twice at the same time', async () => {
  const hub = await setUp();
  const first = hub.run();
  await expect(hub.run()).rejects.toThrow('Another deploy is still running.');
  await first;
});
