/** Runs the updater and ends it without warning after one step, as a power cut would. */
import { update } from '../../scripts/updater.ts';
import { hubPidFrom } from './updatable-hub.ts';

const { root, checks, hubLog, pidFile, step } = JSON.parse(process.argv[2]!) as Record<
  'root' | 'checks' | 'hubLog' | 'pidFile' | 'step',
  string
>;
await update({
  root,
  checks,
  hubLog,
  hubPid: hubPidFrom(pidFile),
  outdatedServices: () => [],
  log: () => {},
  startTime: 10_000,
  afterStep: (name) => {
    if (name === step) process.kill(process.pid, 'SIGKILL');
  },
});
console.log('finished');
