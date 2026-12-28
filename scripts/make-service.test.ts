import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { hubPlist, stableNodePath, updatePlist } from './make-service.ts';

const service = {
  node: '/opt/homebrew/bin/node',
  root: '/Users/sam/Kids & <home>',
  user: 'sam',
  log: '/Users/sam/Library/Logs/family-hub.log',
};

/** Has the system check the definition, and returns what it reads in it. */
function read(plist: string) {
  const file = join(mkdtempSync(join(tmpdir(), 'hub-')), 'service.plist');
  writeFileSync(file, plist);
  execFileSync('plutil', ['-lint', file]);
  return JSON.parse(
    execFileSync('plutil', ['-convert', 'json', '-o', '-', file], { encoding: 'utf8' }),
  );
}

test.runIf(process.platform === 'darwin')('writes definitions that launchd can read', () => {
  const common = { UserName: 'sam', RunAtLoad: true, WorkingDirectory: service.root };
  const hub = read(hubPlist(service));
  expect(hub).toMatchObject({
    ...common,
    Label: 'com.familyhub.hub',
    KeepAlive: true,
    ProgramArguments: [service.node, `${service.root}/src/server/main.ts`],
  });
  const update = read(updatePlist(service));
  expect(update).toMatchObject({
    ...common,
    Label: 'com.familyhub.update',
    StartInterval: 60,
    ProgramArguments: [service.node, `${service.root}/scripts/update.ts`],
  });
  // npm is beside node, where launchd does not look by itself.
  expect(update.EnvironmentVariables.PATH).toMatch(/^\/opt\/homebrew\/bin:/);
  expect(update).not.toHaveProperty('KeepAlive');
});

test('prefers a node path that survives upgrades', () => {
  const directory = mkdtempSync(join(tmpdir(), 'hub-'));
  const real = join(directory, 'node-26.1.0');
  const bin = join(directory, 'bin');
  writeFileSync(real, '');
  mkdirSync(bin);
  symlinkSync(real, join(bin, 'node'));
  expect(stableNodePath(`/nowhere:${bin}`, real)).toBe(join(bin, 'node'));
  expect(stableNodePath('/nowhere', real)).toBe(real);
});

test('never runs a command itself', () => {
  expect(readFileSync('scripts/make-service.ts', 'utf8')).not.toContain('child_process');
});
