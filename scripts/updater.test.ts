import { execFileSync, spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test as base, vi } from 'vitest';
import { updatableHub } from '../tests/fixtures/updatable-hub.ts';
import { forgetFailed, run } from './updater.ts';

vi.setConfig({ testTimeout: 60_000, hookTimeout: 20_000 });
// npm otherwise waits for more than a minute before it gives up.
process.env.npm_config_fetch_retries = '0';

type Hub = Awaited<ReturnType<typeof updatableHub>>;

/** Each test has a hub of its own, so that they can run at the same time. */
const test = base.extend<{ hub: Hub }>({
  hub: async ({}, use) => {
    const hub = await updatableHub();
    await use(hub);
    await hub.close();
  },
});

const installed = (hub: Hub) => hub.git('rev-parse', 'HEAD');
const log = (hub: Hub) => hub.logged.join('\n');
const backups = (hub: Hub) => readdirSync(join(hub.root, 'data/backups'));

/** A busy computer can take a moment to answer, so this asks more than once. */
const expectRunning = (hub: Hub, commit: string) =>
  vi.waitFor(async () => expect(await hub.running(), log(hub)).toBe(commit), 10_000);

async function expectUntouched(hub: Hub) {
  expect(installed(hub)).toBe(hub.first);
  await expectRunning(hub, hub.first);
  expect(hub.starts()).toBe(1);
  expect(hub.read('dist/index.html')).toBe('version 1.0.1');
  expect(hub.read('node_modules/part/index.js')).toBe('// The first one');
  expect(hub.has('build/next')).toBe(false);
}

async function expectBack(hub: Hub) {
  expect(installed(hub)).toBe(hub.first);
  expect(hub.git('symbolic-ref', '--short', 'HEAD')).toBe('main');
  expect(hub.git('status', '--porcelain')).toBe('');
  await expectRunning(hub, hub.first);
  expect(hub.read('dist/index.html')).toBe('version 1.0.1');
  expect(hub.read('node_modules/part/index.js')).toBe('// The first one');
  expect(hub.has('build/next')).toBe(false);
  expect(hub.has('build/previous')).toBe(false);
}

describe.concurrent('usual updates', () => {
  test('installs a version and leaves the configuration and data alone', async ({ hub }) => {
    hub.addMeal('Tacos');
    const config = hub.read('config.json');
    const bystander = spawn('sleep', ['60']);
    const version = hub.merge();
    await hub.update();
    await expectRunning(hub, version);
    expect(installed(hub)).toBe(version);
    expect(hub.git('symbolic-ref', '--short', 'HEAD')).toBe('main');
    expect(hub.read('dist/index.html')).toBe('version 1.0.2');
    // The old version answered while the new one was built.
    expect(hub.read('dist/during')).toBe(hub.first);
    expect(hub.starts()).toBe(2);
    expect(hub.read('config.json')).toBe(config);
    expect(hub.meals()).toContain('Tacos');
    expect(backups(hub)).toHaveLength(1);
    expect(hub.has('build/next')).toBe(false);
    expect(hub.has('build/previous')).toBe(false);
    expect(bystander.exitCode).toBeNull();
    expect(bystander.signalCode).toBeNull();
    bystander.kill();

    // Nothing more happens until there is another version.
    const { asked } = hub.api;
    const lines = hub.logged.length;
    await hub.update();
    expect(hub.api.asked).toBe(asked);
    expect(hub.logged).toHaveLength(lines);
  });

  test('goes straight to the newest of several versions', async ({ hub }) => {
    hub.merge({ exits: true });
    const newest = hub.merge();
    await hub.update();
    await expectRunning(hub, newest);
  });

  test('keeps the last five copies of the data', async ({ hub }) => {
    for (let i = 1; i <= 7; i++) hub.write(`data/backups/before-2020-01-0${i}-abc.db`, '');
    hub.write('data/backups/mine.db', '');
    hub.merge();
    await hub.update();
    const names = backups(hub).sort();
    expect(names).toHaveLength(6);
    expect(names).toContain('mine.db');
    expect(names).not.toContain('before-2020-01-03-abc.db');
    expect(names).toContain('before-2020-01-04-abc.db');
  });

  test('never runs twice at once', async ({ hub }) => {
    const version = hub.merge();
    expect((await Promise.all([hub.update(), hub.update()])).sort()).toEqual([false, true]);
    await expectRunning(hub, version);
    expect(hub.starts()).toBe(2);
  });
});

describe.concurrent('waiting', () => {
  test('waits for checks, says so once, and asks at most every two minutes', async ({ hub }) => {
    const version = hub.merge({}, { checks: null });
    await hub.update();
    await hub.update(1);
    expect(hub.api.asked).toBe(1);
    await hub.update(1);
    expect(hub.api.asked).toBe(2);
    expect(hub.logged).toHaveLength(1);
    expect(log(hub)).toContain('waiting for its checks');
    await expectUntouched(hub);
    hub.setChecks(version, 'success');
    await hub.update();
    await expectRunning(hub, version);
  });

  test('does not install a version that failed its checks', async ({ hub }) => {
    hub.merge({}, { checks: 'failure' });
    await hub.update();
    await hub.update();
    expect(hub.logged).toHaveLength(1);
    expect(log(hub)).toContain('did not pass');
    await expectUntouched(hub);
  });

  test('goes on when GitHub answers again', async ({ hub }) => {
    const version = hub.merge();
    hub.api.status = 403;
    await hub.update();
    await hub.update();
    expect(hub.logged).toHaveLength(1);
    expect(log(hub)).toContain('status 403');
    hub.disconnect();
    await hub.update();
    expect(hub.logged).toHaveLength(1);
    await expectUntouched(hub);
    hub.api.status = 200;
    hub.connect();
    await hub.update();
    await expectRunning(hub, version);
  });

  test('pauses for an edited file and keeps the edit', async ({ hub }) => {
    const version = hub.merge();
    hub.write('build.js', '// Mine');
    await hub.update();
    await hub.update();
    expect(hub.logged).toHaveLength(1);
    expect(log(hub)).toContain('build.js');
    expect(hub.read('build.js')).toBe('// Mine');
    await expectUntouched(hub);
    hub.git('restore', 'build.js');
    await hub.update();
    await expectRunning(hub, version);
  });

  test('pauses while an earlier version or another branch is in place', async ({ hub }) => {
    hub.merge();
    hub.git('checkout', '-q', '--detach');
    await hub.update();
    await hub.update();
    expect(hub.logged).toHaveLength(1);
    hub.git('switch', '-q', '-c', 'try');
    await hub.update();
    expect(hub.logged).toHaveLength(2);
    expect(hub.api.asked).toBe(0);
    await expectUntouched(hub);
  });

  test('pauses while the hub’s service is not loaded', async ({ hub }) => {
    hub.merge();
    hub.setup.hubPid = async () => undefined;
    await hub.update();
    await expectUntouched(hub);
  });

  test('does not install a version that does not follow from the installed one', async ({ hub }) => {
    hub.git('-c', 'user.name=T', '-c', 'user.email=t@example.com', 'commit', '-q', '--allow-empty', '-m', 'Mine');
    const mine = installed(hub);
    hub.merge();
    await hub.update();
    expect(log(hub)).toContain('by hand');
    expect(installed(hub)).toBe(mine);
  });

  test('reports services that have to be installed again, once', async ({ hub }) => {
    let outdated = ['com.familyhub.hub'];
    hub.setup.outdatedServices = () => outdated;
    await hub.update();
    await hub.update();
    expect(hub.logged).toHaveLength(1);
    expect(log(hub)).toContain('npm run service');
    outdated = [];
    await hub.update();
    expect(hub.logged).toHaveLength(1);
  });
});

describe.concurrent('versions that cannot be prepared', () => {
  test('keeps the running version when a build fails, and does not try again', async ({ hub }) => {
    hub.merge({ buildFails: true });
    await hub.update();
    expect(log(hub)).toContain('This version cannot be built.');
    const lines = hub.logged.length;
    await hub.update();
    expect(hub.logged).toHaveLength(lines);
    await expectUntouched(hub);
    const fix = hub.merge();
    await hub.update();
    await expectRunning(hub, fix);
  });

  test('ends a build that takes too long', async ({ hub }) => {
    hub.merge({}, { files: { 'build.js': 'setInterval(() => {}, 1000);' } });
    hub.setup.buildTime = 1_500;
    await hub.update();
    expect(log(hub)).toContain('took too long');
    await expectUntouched(hub);
  });

  test('refuses a version that needs a newer Node.js', async ({ hub }) => {
    hub.merge({}, { engine: '>=99' });
    await hub.update();
    expect(log(hub)).toContain('EBADENGINE');
    await expectUntouched(hub);
  });

  test('tries again after the connection was lost', async ({ hub }) => {
    hub.merge({}, { registry: 'http://127.0.0.1:9' });
    await hub.update();
    await hub.update();
    expect(log(hub)).toContain('could not be reached');
    expect(hub.logged.filter((text) => text.startsWith('Preparing'))).toHaveLength(2);
    expect(hub.has('build/failed-version')).toBe(false);
    await expectUntouched(hub);
  });
});

describe.concurrent('versions that do not run', () => {
  test('puts the previous version back when the new one exits', async ({ hub }) => {
    const failed = hub.merge({ exits: true });
    await hub.update();
    expect(log(hub)).toContain('It keeps stopping.');
    expect(log(hub)).toContain('This version is broken.');
    expect(log(hub)).toContain(failed.slice(0, 7));
    await expectBack(hub);
    const lines = hub.logged.length;
    await hub.update();
    expect(hub.logged).toHaveLength(lines);
    const fix = hub.merge();
    await hub.update();
    await expectRunning(hub, fix);
  });

  test('puts the previous version back when the new one never answers', async ({ hub }) => {
    hub.merge({ silent: true });
    await hub.update();
    expect(log(hub)).toContain('did not answer');
    await expectBack(hub);
  });

  test('puts the data back when the failed version changed its format', async ({ hub }) => {
    hub.addMeal('Tacos');
    hub.merge({ silent: true, data: 2 });
    await hub.update();
    await expectBack(hub);
    expect(hub.meals()).toContain('Tacos');
    expect(hub.meals()).not.toContain('from version 2');
    expect(backups(hub).filter((name) => name.startsWith('replaced-'))).toHaveLength(1);
  });

  test('leaves the data alone when its format did not change', async ({ hub }) => {
    hub.merge({ exits: true });
    await hub.update();
    await expectBack(hub);
    expect(backups(hub).filter((name) => name.startsWith('replaced-'))).toEqual([]);
  });

  test('installs a version that refused the configuration, once it is corrected', async ({ hub }) => {
    const version = hub.merge({ needs: 'people' });
    await hub.update();
    expect(log(hub)).toContain('"people" is missing.');
    expect(log(hub)).toContain('--retry');
    await expectBack(hub);
    hub.write('config.json', JSON.stringify({ ...JSON.parse(hub.read('config.json')), people: 1 }));
    await hub.update();
    await expectRunning(hub, hub.first);
    expect(forgetFailed(hub.root)).toBe(version);
    expect(forgetFailed(hub.root)).toBeNull();
    await hub.update();
    await expectRunning(hub, version);
  });
});

describe.concurrent('interruptions', () => {
  const interrupt = (hub: Hub, step: string) => {
    const { root, checks, hubLog } = hub.setup;
    const options = JSON.stringify({ root, checks, hubLog, pidFile: hub.pidFile, step });
    // Asynchronous, because the stand-ins for GitHub and launchd are in this process.
    return new Promise<string | null>((done) => {
      spawn(process.execPath, ['tests/fixtures/interrupted-update.ts', options], {
        stdio: 'ignore',
      }).on('exit', (_, signal) => done(signal));
    });
  };

  test.for([
    'noted',
    'moved the old node_modules',
    'moved the new node_modules',
    'moved the old dist',
    'moved the new dist',
    'switched',
  ])('goes back, and then installs the version, when interrupted after: %s', async (step, { hub }) => {
    hub.addMeal('Tacos');
    const version = hub.merge({ data: 2 });
    expect(await interrupt(hub, step)).toBe('SIGKILL');
    // GitHub does not answer at first, to show the state between the two.
    hub.api.status = 500;
    await hub.update();
    expect(log(hub)).toContain('was interrupted');
    await expectBack(hub);
    expect(hub.meals()).toContain('Tacos');
    hub.api.status = 200;
    await hub.update();
    await expectRunning(hub, version);
  });

  test('keeps the new version when it was already running', async ({ hub }) => {
    const version = hub.merge({ data: 2 });
    expect(await interrupt(hub, 'started')).toBe('SIGKILL');
    hub.addMeal('Entered since');
    await hub.update();
    await expectRunning(hub, version);
    expect(hub.starts()).toBe(2);
    expect(hub.meals()).toContain('Entered since');
  });
});

test('ends a command with everything it started', async ({ hub }) => {
  const name = `6${Date.now() % 100_000}`;
  await expect(run('sh', ['-c', `sleep ${name} & wait`], hub.root, 500)).rejects.toThrow('too long');
  const processes = execFileSync('ps', ['-axo', 'command'], { encoding: 'utf8' });
  expect(processes.split('\n')).not.toContain(`sleep ${name}`);
});
