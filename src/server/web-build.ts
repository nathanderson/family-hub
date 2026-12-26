import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface WebBuild {
  directory: string;
  version: string;
  indexHtml: string;
}

/**
 * The version is a hash of index.html, which names every other file by its content hash. It
 * therefore changes when the web build does, and not when the hub merely restarts.
 */
export function readWebBuild(directory: string): WebBuild {
  const path = join(directory, 'index.html');
  if (!existsSync(path)) {
    throw new Error(`The display has not been built: ${path} is missing. Run "npm run build".`);
  }
  const html = readFileSync(path, 'utf8');
  const version = createHash('sha256').update(html).digest('hex').slice(0, 12);
  return { directory, version, indexHtml: html.replace('__HUB_VERSION__', version) };
}
