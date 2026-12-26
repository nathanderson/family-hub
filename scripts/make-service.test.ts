import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { plist, stableNodePath } from './make-service.ts';

const service = {
  node: '/opt/homebrew/bin/node',
  root: '/Users/sam/Kids & <home>',
  user: 'sam',
  log: '/Users/sam/Library/Logs/family-hub.log',
};

test.runIf(process.platform === 'darwin')('writes a definition that launchd can read', () => {
  const file = join(mkdtempSync(join(tmpdir(), 'hub-')), 'hub.plist');
  writeFileSync(file, plist(service));
  execFileSync('plutil', ['-lint', file]);
  const json = execFileSync('plutil', ['-convert', 'json', '-o', '-', file], { encoding: 'utf8' });
  expect(JSON.parse(json)).toMatchObject({
    UserName: 'sam',
    RunAtLoad: true,
    KeepAlive: true,
    WorkingDirectory: service.root,
    ProgramArguments: [service.node, `${service.root}/src/server/main.ts`],
  });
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
