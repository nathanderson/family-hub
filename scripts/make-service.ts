/**
 * Writes the launchd service definitions that start the hub when the Mac boots and keep it up to
 * date, and prints the commands that install them. Those need an administrator, so this script
 * leaves them to you.
 */
import { existsSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { homedir, userInfo } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const HUB = 'com.familyhub.hub';
export const UPDATE = 'com.familyhub.update';

const escape = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export interface Service {
  node: string;
  root: string;
  user: string;
  log: string;
}

const string = (value: string) => `<string>${escape(value)}</string>`;

function plist(label: string, script: string, { node, root, user, log }: Service, rest: string) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  ${string(label)}
  <key>UserName</key>
  ${string(user)}
  <key>WorkingDirectory</key>
  ${string(root)}
  <key>ProgramArguments</key>
  <array>
    ${string(node)}
    ${string(join(root, script))}
  </array>
  <key>RunAtLoad</key>
  <true/>
${rest}
  <key>StandardOutPath</key>
  ${string(log)}
  <key>StandardErrorPath</key>
  ${string(log)}
</dict>
</plist>
`;
}

export const hubPlist = (service: Service) =>
  plist(HUB, 'src/server/main.ts', service, '  <key>KeepAlive</key>\n  <true/>');

/** launchd never starts a service again while it is still running. */
export const updatePlist = (service: Service) =>
  plist(
    UPDATE,
    'scripts/update.ts',
    service,
    `  <key>StartInterval</key>
  <integer>60</integer>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key>
    ${string(`${dirname(service.node)}:/usr/bin:/bin:/usr/sbin:/sbin`)}
  </dict>`,
  );

/**
 * Prefers the path found through PATH, such as /opt/homebrew/bin/node. The real path contains the
 * version number with Homebrew, and disappears when Node is upgraded.
 */
export function stableNodePath(path = process.env.PATH ?? '', real = process.execPath): string {
  const target = realpathSync(real);
  const candidates = path.split(delimiter).map((directory) => join(directory, 'node'));
  return candidates.find((file) => existsSync(file) && realpathSync(file) === target) ?? real;
}

export const logFile = (name: string) => join(homedir(), 'Library/Logs', `${name}.log`);
export const installedFile = (label: string) => `/Library/LaunchDaemons/${label}.plist`;

/** Both services as they should be installed for the hub in this folder. */
export function definitions(root: string) {
  const common = { node: stableNodePath(), root, user: userInfo().username };
  return [
    { label: HUB, content: hubPlist({ ...common, log: logFile('family-hub') }) },
    { label: UPDATE, content: updatePlist({ ...common, log: logFile('family-hub-update') }) },
  ];
}

function main() {
  const root = resolve(import.meta.dirname, '..');
  const file = (label: string) => join(root, 'build', `${label}.plist`);
  mkdirSync(join(root, 'build'), { recursive: true });
  for (const { label, content } of definitions(root)) writeFileSync(file(label), content);

  const install = (label: string) => `  sudo launchctl bootout system/${label}    # fails harmlessly if it is not installed
  sudo install -o root -g wheel -m 644 "${file(label)}" ${installedFile(label)}
  sudo launchctl bootstrap system ${installedFile(label)}`;
  const uninstall = (label: string) => `  sudo launchctl bootout system/${label}
  sudo rm ${installedFile(label)}`;
  console.log(`Wrote ${file(HUB)}
  and ${file(UPDATE)}
They run ${stableNodePath()} and log to ${logFile('family-hub')}
  and ${logFile('family-hub-update')}

To install the hub, or to update its installed service definition:
${install(HUB)}

To install automatic updates, or to update their installed service definition:
${install(UPDATE)}

To restart the hub:
  sudo launchctl kickstart -k system/${HUB}

To stop automatic updates for good:
${uninstall(UPDATE)}

To uninstall the hub:
${uninstall(HUB)}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
