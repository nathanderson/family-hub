import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { deployed } from './deployed.ts';

test('reads what was deployed, and nothing elsewhere', () => {
  const root = mkdtempSync(join(tmpdir(), 'hub-deployed-'));
  expect(deployed(root)).toBeNull();
  writeFileSync(join(root, 'deployed'), 'main 3a4100b\n');
  expect(deployed(root)).toBe('main 3a4100b');
});
