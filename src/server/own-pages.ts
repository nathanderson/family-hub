import { isIP } from 'node:net';

/**
 * Whether a request to change something comes from one of the hub's own pages. There is no sign-in,
 * so this is what keeps other websites, open in a browser at home, from changing anything.
 */
export function isFromOwnPage(host: string | undefined, origin: string | undefined): boolean {
  if (!host || !origin) return false;
  const address = URL.parse(`http://${host}`);
  if (!address) return false;
  // Browsers say which page a request comes from, and pages cannot change that.
  const from = URL.parse(origin);
  if (!from || !/^https?:$/.test(from.protocol) || from.host !== address.host) return false;
  // Someone could point their own domain at the hub. They cannot do that with these.
  const name = address.hostname;
  return isIP(name.replace(/^\[|\]$/g, '')) > 0 || name === 'localhost' || name.endsWith('.local');
}
