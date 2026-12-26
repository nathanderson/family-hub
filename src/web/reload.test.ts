// @vitest-environment jsdom
import { beforeEach, expect, test } from 'vitest';
import { nightlyReloadDue, shouldReload } from './reload.ts';

const NY = 'America/New_York';
const at = (iso: string) => Date.parse(iso);
const hub = (version: string) => ({ version, timeZone: NY });

beforeEach(() => sessionStorage.clear());

test('is due once 3:00 AM has passed since the page loaded', () => {
  const loadedAt = at('2026-12-25T15:00:00Z');
  expect(nightlyReloadDue(loadedAt, at('2026-12-26T05:30:00Z'), NY)).toBe(false);
  expect(nightlyReloadDue(loadedAt, at('2026-12-26T07:59:59Z'), NY)).toBe(false);
  expect(nightlyReloadDue(loadedAt, at('2026-12-26T08:00:00Z'), NY)).toBe(true);
});

test('happens once a night', () => {
  const reloaded = at('2026-12-26T08:00:05Z');
  expect(nightlyReloadDue(reloaded, at('2026-12-26T08:01:00Z'), NY)).toBe(false);
  expect(nightlyReloadDue(reloaded, at('2026-12-27T07:59:00Z'), NY)).toBe(false);
  expect(nightlyReloadDue(reloaded, at('2026-12-27T08:00:00Z'), NY)).toBe(true);
});

test('covers a page loaded shortly before 3:00 AM, and both daylight saving nights', () => {
  expect(nightlyReloadDue(at('2026-12-26T07:50:00Z'), at('2026-12-26T08:00:00Z'), NY)).toBe(true);
  // 2:00 AM becomes 3:00 AM.
  expect(nightlyReloadDue(at('2027-03-14T06:59:00Z'), at('2027-03-14T07:00:00Z'), NY)).toBe(true);
  // 1:00 AM happens twice.
  expect(nightlyReloadDue(at('2026-11-01T04:00:00Z'), at('2026-11-01T07:59:00Z'), NY)).toBe(false);
  expect(nightlyReloadDue(at('2026-11-01T04:00:00Z'), at('2026-11-01T08:00:00Z'), NY)).toBe(true);
});

test('reloads for a new version, but only once per version', () => {
  const now = at('2026-12-25T15:00:00Z');
  const page = { version: 'v1', loadedAt: now };
  expect(shouldReload(page, hub('v1'), now)).toBe(false);
  expect(shouldReload(page, hub('v2'), now)).toBe(true);
  // The page came back still claiming to be v1.
  expect(shouldReload(page, hub('v2'), now)).toBe(false);
  expect(shouldReload(page, hub('v3'), now)).toBe(true);
});

test('reloads when a deployment is rolled back', () => {
  const now = at('2026-12-25T15:00:00Z');
  expect(shouldReload({ version: 'v1', loadedAt: now }, hub('v2'), now)).toBe(true);
  expect(shouldReload({ version: 'v2', loadedAt: now }, hub('v1'), now)).toBe(true);
});

test('leaves new versions to the nightly reload when it cannot remember', () => {
  const now = at('2026-12-25T15:00:00Z');
  const page = { version: 'v1', loadedAt: now };
  const broken = () => {
    throw new Error('storage is disabled');
  };
  expect(shouldReload(page, hub('v2'), now, broken)).toBe(false);
  expect(shouldReload(page, hub('v2'), at('2026-12-26T08:00:00Z'), broken)).toBe(true);
});

test('ignores versions in development', () => {
  const now = at('2026-12-25T15:00:00Z');
  expect(shouldReload({ version: null, loadedAt: now }, hub('v2'), now)).toBe(false);
});
