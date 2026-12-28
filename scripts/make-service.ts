/**
 * Writes the launchd service definition that starts the hub when the Mac boots, and prints the
 * commands that install it. Those need an administrator, so this script leaves them to you.
 */
import { existsSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { homedir, userInfo } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const HUB = 'com.familyhub.hub';
/** The copy that `npm run deploy` made last. */
export const SCRIPT = 'live/current/src/server/main.ts';

const escape = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export interface Service {
  node: string;
  root: string;
  user: string;
  log: string;
}

export function hubPlist({ node, root, user, log }: Service): string {
  const string = (value: string) => `<string>${escape(value)}</string>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  ${string(HUB)}
  <key>UserName</key>
  ${string(user)}
  <key>WorkingDirectory</key>
  ${string(root)}
  <key>ProgramArguments</key>
  <array>
    ${string(node)}
    ${string(join(root, SCRIPT))}
  </array>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
  <key>StandardOutPath</key>
  ${string(log)}
  <key>StandardErrorPath</key>
  ${string(log)}
</dict>
</plist>
`;
}

/**
 * Prefers the path found through PATH, such as /opt/homebrew/bin/node. The real path contains the
 * version number with Homebrew, and disappears when Node is upgraded.
 */
export function stableNodePath(path = process.env.PATH ?? '', real = process.execPath): string {
  const target = realpathSync(real);
  const candidates = path.split(delimiter).map((directory) => join(directory, 'node'));
  return candidates.find((file) => existsSync(file) && realpathSync(file) === target) ?? real;
}

function main() {
  const root = resolve(import.meta.dirname, '..');
  if (!existsSync(join(root, SCRIPT))) {
    console.error('There is nothing to run yet. Run "npm run deploy" first.');
    process.exit(1);
  }
  const node = stableNodePath();
  const log = join(homedir(), 'Library/Logs/family-hub.log');
  const file = join(root, 'build', `${HUB}.plist`);
  const installed = `/Library/LaunchDaemons/${HUB}.plist`;
  mkdirSync(join(root, 'build'), { recursive: true });
  writeFileSync(file, hubPlist({ node, root, user: userInfo().username, log }));

  console.log(`Wrote ${file}
It runs ${node} and logs to ${log}

To install the hub, or to update its installed service definition:
  sudo launchctl bootout system/${HUB}    # fails harmlessly if it is not installed
  sudo install -o root -g wheel -m 644 "${file}" ${installed}
  sudo launchctl bootstrap system ${installed}

To restart the hub:
  sudo launchctl kickstart -k system/${HUB}

To uninstall the hub:
  sudo launchctl bootout system/${HUB}
  sudo rm ${installed}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
