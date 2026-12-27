import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { runningCommit } from './running-commit.ts';

test('names the commit of a repository, and nothing elsewhere', () => {
  const root = mkdtempSync(join(tmpdir(), 'hub-commit-'));
  expect(runningCommit(root)).toBeNull();
  const git = (...args: string[]) =>
    execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@example.com', ...args], {
      cwd: root,
      encoding: 'utf8',
    });
  git('init', '-q');
  expect(runningCommit(root)).toBeNull();
  git('commit', '-q', '--allow-empty', '-m', 'First');
  expect(runningCommit(root)).toBe(git('rev-parse', 'HEAD').trim());
});
