import { expect, test } from 'vitest';
import { isFromOwnPage } from './own-pages.ts';

test.each([
  ['192.168.1.20:8080', 'http://192.168.1.20:8080'],
  ['mac-mini.local:8080', 'http://mac-mini.local:8080'],
  ['Mac-mini.local:8080', 'http://mac-mini.local:8080'],
  // The display over USB, and Vite passing requests on in development.
  ['localhost:5173', 'http://localhost:5173'],
  ['[fd00::20]:8080', 'http://[fd00::20]:8080'],
  // Browsers leave out the usual port.
  ['mac-mini.local', 'http://mac-mini.local'],
])('accepts %s from %s', (host, origin) => {
  expect(isFromOwnPage(host, origin)).toBe(true);
});

test.each([
  ['another website', '192.168.1.20:8080', 'https://example.com'],
  ['another port of the same computer', '192.168.1.20:8080', 'http://192.168.1.20:3000'],
  ['a page without an address', '192.168.1.20:8080', 'null'],
  ['no origin', '192.168.1.20:8080', undefined],
  ['no host', undefined, 'http://192.168.1.20:8080'],
  ['a domain pointed at the hub', 'example.com:8080', 'http://example.com:8080'],
  ['a domain that looks like an address', '192.168.1.20.example.com', 'http://192.168.1.20.example.com'],
  ['a domain that looks local', 'mac.local.example.com', 'http://mac.local.example.com'],
  ['nonsense', 'a b', 'nonsense'],
])('refuses %s', (_, host, origin) => {
  expect(isFromOwnPage(host, origin)).toBe(false);
});
