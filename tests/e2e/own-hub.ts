/** For tests that change what the hub stores. */
import { expect, test as base, type Page } from '@playwright/test';
import type { HubState, ManageState } from '../../src/shared/api.ts';
import { startHub } from './hub.ts';

export { expect };

/** A hub of its own for each test that changes something. */
export const test = base.extend<{ hub: string }>({
  hub: async ({}, use) => {
    const { address, close } = await startHub(0);
    await use(address);
    await close();
  },
});

export const state = async (hub: string) => (await (await fetch(`${hub}/api/state`)).json()) as HubState;
/** Changes the hub as one of its own pages would. */
export async function change(hub: string, method: string, path: string, body?: object) {
  const response = await fetch(hub + path, {
    method,
    headers: { origin: hub, 'content-type': 'application/json' },
    ...(body && { body: JSON.stringify(body) }),
  });
  expect(response.status).toBe(200);
  return (await response.json()) as ManageState;
}

/** Nothing to the side of the screen, and nothing too small to touch or read. */
export async function expectUsable(page: Page) {
  const { width } = page.viewportSize()!;
  const found = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    zoom: window.visualViewport!.scale,
    controls: [...document.querySelectorAll('button, input, select, a')].map((control) => {
      const { left, right, height } = control.getBoundingClientRect();
      const cut = control.matches('button') && control.scrollWidth > control.clientWidth;
      return { left, right, height, cut, font: parseFloat(getComputedStyle(control).fontSize) };
    }),
  }));
  expect(found.width).toBe(width);
  expect(found.zoom).toBe(1);
  for (const { left, right, height, cut, font } of found.controls) {
    expect(left).toBeGreaterThanOrEqual(0);
    expect(right).toBeLessThanOrEqual(width);
    expect(height).toBeGreaterThanOrEqual(48);
    expect(font).toBeGreaterThanOrEqual(16);
    expect(cut).toBe(false);
  }
}
