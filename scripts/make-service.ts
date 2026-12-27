/**
 * Writes the launchd service definition that starts the hub when the Mac boots, and prints the
 * commands that install it. Those need an administrator, so this script leaves them to you.
 */
import { existsSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { homedir, userInfo } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const LABEL = 'com.familyhub.hub';

const escape = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export interface Service {
  node: string;
  root: string;
  user: string;
  log: string;
}

export function plist({ node, root, user, log }: Service): string {
  const string = (value: string) => `<string>${escape(value)}</string>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  ${string(LABEL)}
  <key>UserName</key>
  ${string(user)}
  <key>WorkingDirectory</key>
  ${string(root)}
  <key>ProgramArguments</key>
  <array>
    ${string(node)}
    ${string(join(root, 'src/server/main.ts'))}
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
  const log = join(homedir(), 'Library/Logs/family-hub.log');
  const node = stableNodePath();
  const file = join(root, 'build', `${LABEL}.plist`);
  mkdirSync(join(root, 'build'), { recursive: true });
  writeFileSync(file, plist({ node, root, user: userInfo().username, log }));

  const installed = `/Library/LaunchDaemons/${LABEL}.plist`;
  console.log(`Wrote ${file}
It runs ${node} and logs to ${log}

To install the hub, or to update the installed service definition:
  sudo launchctl bootout system/${LABEL}    # fails harmlessly if it is not installed
  sudo install -o root -g wheel -m 644 "${file}" ${installed}
  sudo launchctl bootstrap system ${installed}

To restart it:
  sudo launchctl kickstart -k system/${LABEL}

To uninstall it:
  sudo launchctl bootout system/${LABEL}
  sudo rm ${installed}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
