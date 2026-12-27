import { expect, test } from 'vitest';

test('fails on purpose, to see that the checks notice', () => {
  expect(1).toBe(2);
});
