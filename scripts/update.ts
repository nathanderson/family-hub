/**
 * Looks for a new version of the hub and installs it. launchd runs this every minute, as set up by
 * `npm run service`. After a version has failed because of something on this Mac:
 *
 *   node scripts/update.ts --retry
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { definitions, HUB, installedFile, logFile } from './make-service.ts';
import { checksUrl, servicePid, short } from './update-decisions.ts';
import { forgetFailed, run, update } from './updater.ts';

const root = resolve(import.meta.dirname, '..');

const log = (text: string) => console.log(`${new Date().toLocaleString('sv-SE')} ${text}`);

async function hubPid() {
  let output: string;
  try {
    output = await run('/bin/launchctl', ['print', `system/${HUB}`], root, 10_000);
  } catch (error) {
    // launchctl's answer when there is no such service.
    if ((error as { code?: number }).code === 113) return undefined;
    throw error;
  }
  return servicePid(output, HUB);
}

/** Compares only what is installed. Whether to install something is the owner's choice. */
const outdatedServices = () =>
  definitions(root)
    .filter(({ label, content }) => {
      const file = installedFile(label);
      return existsSync(file) && readFileSync(file, 'utf8') !== content;
    })
    .map(({ label }) => label);

const args = process.argv.slice(2);
if (args.length > 1 || (args[0] && args[0] !== '--retry')) {
  console.error('Usage: node scripts/update.ts [--retry]');
  process.exit(1);
}
if (args[0] === '--retry') {
  const commit = forgetFailed(root);
  console.log(
    commit
      ? `Version ${short(commit)} will be tried again within a few minutes.`
      : 'No version has failed.',
  );
} else {
  const checks = checksUrl(await run('git', ['remote', 'get-url', 'origin'], root, 10_000));
  if (!checks) {
    console.error('This folder was not cloned from GitHub, so there is nothing to follow.');
    process.exit(1);
  }
  const setup = { root, checks, hubPid, hubLog: logFile('family-hub'), outdatedServices, log };
  if (!(await update(setup))) log('Another update is still running.');
}
