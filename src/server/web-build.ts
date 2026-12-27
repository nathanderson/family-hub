import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface WebBuild {
  directory: string;
  version: string;
  indexHtml: string;
  manageHtml: string;
}

function read(path: string): string {
  if (existsSync(path)) return readFileSync(path, 'utf8');
  throw new Error(`The display has not been built: ${path} is missing. Run "npm run build".`);
}

/**
 * The version is a hash of index.html, which names every other file by its content hash. It
 * therefore changes when the display does, and not when the hub merely restarts. The phone page is
 * built apart, in a folder of its own, so a change to it alone does not reload the display.
 */
export function readWebBuild(directory: string): WebBuild {
  const html = read(join(directory, 'index.html'));
  const manageHtml = read(join(directory, 'manage/manage.html'));
  const version = createHash('sha256').update(html).digest('hex').slice(0, 12);
  return { directory, version, indexHtml: html.replace('__HUB_VERSION__', version), manageHtml };
}
