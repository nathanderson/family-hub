import { expect, test } from 'vitest';
import {
  checksUrl,
  choose,
  isConnectionProblem,
  mayAsk,
  paused,
  reasonIn,
  servicePid,
  type Run,
} from './update-decisions.ts';

const run = (head_sha: string, conclusion: string | null, other: Partial<Run> = {}): Run => ({
  run_number: 1,
  head_sha,
  head_branch: 'main',
  event: 'push',
  status: conclusion ? 'completed' : 'in_progress',
  conclusion,
  ...other,
});

test('asks GitHub no more than every two minutes', () => {
  expect(mayAsk(undefined, 1_000_000)).toBe(true);
  expect(mayAsk(1_000_000, 1_000_000 + 119_000)).toBe(false);
  expect(mayAsk(1_000_000, 1_000_000 + 120_000)).toBe(true);
  // The clock was set back.
  expect(mayAsk(1_000_000, 0)).toBe(true);
});

test('pauses unless the hub’s service is loaded, on main and without edits', () => {
  const folder = { hubLoaded: true, branch: 'main', edited: [] };
  expect(paused(folder)).toBeNull();
  expect(paused({ ...folder, hubLoaded: false })?.text).toContain('service');
  expect(paused({ ...folder, branch: null })?.text).toContain('at an earlier commit');
  expect(paused({ ...folder, branch: 'try' })?.text).toContain('on "try"');
  expect(paused({ ...folder, edited: ['README.md'] })?.text).toContain('README.md');
});

test('installs the newest version whose checks passed', () => {
  expect(choose(['c', 'b'], [run('c', 'success'), run('b', 'success')], null)).toEqual({
    install: 'c',
  });
});

test('waits while checks are running or have not started', () => {
  expect(choose(['c'], [run('c', null)], null)).toMatchObject({ wait: { kind: 'waiting c' } });
  expect(choose(['c'], [], null)).toMatchObject({ wait: { kind: 'waiting c' } });
});

test('does not install a version whose checks failed or were cancelled', () => {
  for (const conclusion of ['failure', 'cancelled', 'timed_out', 'skipped']) {
    expect(choose(['c'], [run('c', conclusion)], null)).toMatchObject({
      wait: { kind: 'checks failed c' },
    });
  }
});

test('installs an earlier version when the newest is not ready or failed its checks', () => {
  for (const conclusion of [null, 'failure']) {
    const runs = [run('c', conclusion), run('b', 'success')];
    expect(choose(['c', 'b'], runs, null)).toEqual({ install: 'b' });
  }
});

test('passes over a version that failed here and everything before it', () => {
  const runs = [run('c', null), run('b', 'success'), run('a', 'success')];
  expect(choose(['c', 'b', 'a'], runs, 'b')).toMatchObject({ wait: { kind: 'waiting c' } });
  expect(choose(['c', 'b', 'a'], [run('c', 'success')], 'b')).toEqual({ install: 'c' });
});

test('counts only the latest run for a push to main', () => {
  const again = [run('c', 'success'), run('c', 'failure', { run_number: 2 })];
  expect(choose(['c'], again, null)).toMatchObject({ wait: { kind: 'checks failed c' } });
  expect(choose(['c'], [run('c', 'success', { event: 'pull_request' })], null)).toHaveProperty(
    'wait',
  );
  expect(choose(['c'], [run('c', 'success', { head_branch: 'other' })], null)).toHaveProperty(
    'wait',
  );
});

test('finds where GitHub lists the checks', () => {
  const url =
    'https://api.github.com/repos/sam/hub/actions/workflows/checks.yml/runs?branch=main&event=push&per_page=100';
  expect(checksUrl('https://github.com/sam/hub.git\n')).toBe(url);
  expect(checksUrl('https://github.com/sam/hub')).toBe(url);
  expect(checksUrl('git@github.com:sam/hub.git')).toBe(url);
  expect(checksUrl('/Users/sam/hub.git')).toBeNull();
});

test('reads the process ID of the hub’s service and of nothing else', () => {
  const output = `system/com.familyhub.hub = {
\tactive count = 1
\tstate = running
\tenvironment = {
\t\tpid = 7
\t}
\tpid = 438
\tlast exit code = (never exited)
}`;
  expect(servicePid(output, 'com.familyhub.hub')).toBe(438);
  expect(servicePid(output, 'com.familyhub.update')).toBeUndefined();
  expect(servicePid(output.replace('\tpid = 438\n', ''), 'com.familyhub.hub')).toBeNull();
});

test('tells connection problems from those of a version', () => {
  expect(isConnectionProblem('npm error code ENOTFOUND')).toBe(true);
  expect(isConnectionProblem('npm error network request failed')).toBe(true);
  expect(isConnectionProblem('npm error code EBADENGINE')).toBe(false);
  expect(isConnectionProblem('npm error code EINTEGRITY')).toBe(false);
});

test('gives the hub’s explanation once, without its usual log', () => {
  const log = '{"level":30}\n"port" is wrong.\n"port" is wrong.\n';
  expect(reasonIn(log)).toBe('"port" is wrong.');
  expect(reasonIn('{"level":50}\n')).toBe('{"level":50}');
  expect(reasonIn('')).toBe('');
});
