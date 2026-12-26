import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type { HubState } from '../../src/shared/api.ts';
import { minutes, NOW, sampleState, sampleWeather } from '../../src/web/test-data.ts';

// The frame has Roboto and this computer may not, so the tests bring the same font.
const roboto = readFileSync(
  'node_modules/@fontsource/roboto/files/roboto-latin-500-normal.woff2',
).toString('base64');

/**
 * Enlarges text the way the kiosk does when Android's font size setting is raised: font sizes and
 * line heights grow, and nothing else does. The frame arrived with this at 130%.
 */
async function enlargeText(page: Page, scale: number) {
  await page.evaluate((scale) => {
    const root = document.documentElement;
    for (const name of getComputedStyle(root)) {
      if (!name.startsWith('--text-')) continue;
      const font = getComputedStyle(root).getPropertyValue(name);
      root.style.setProperty(name, font.replace(/([\d.]+)px/g, (_, px) => `${px * scale}px`));
    }
  }, scale);
  // The clock is measured again before the next frame is drawn.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done))));
}

async function open(page: Page, changes?: Partial<HubState>, now = NOW) {
  await page.clock.install({ time: now });
  if (changes) {
    await page.route('/api/state', async (route) => {
      const { version } = (await (await route.fetch()).json()) as HubState;
      await route.fulfill({ json: sampleState({ version, ...changes }) });
    });
  }
  await page.goto('/');
  await page.addStyleTag({
    content: `@font-face { font-family: Roboto; font-weight: 500; src: url(data:font/woff2;base64,${roboto}); }`,
  });
  await page.evaluate(() => document.fonts.load('500 32px Roboto'));
  await expect(page.locator('time')).toBeVisible();
}

/**
 * Moves the page's clock in steps shorter than the request timeout. One large jump would run out
 * the timeout before a real response could arrive.
 */
async function pass(page: Page, ms: number) {
  for (let done = 0; done < ms; done += 5_000) {
    await page.clock.runFor(5_000);
    await page.waitForTimeout(15);
  }
}

/** Every piece of text and every icon, with where it is and how large its text is. */
const measure = (page: Page) =>
  page.evaluate(() => {
    const items: { name: string; size: number; box: DOMRect }[] = [];
    const walker = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      const parent = walker.currentNode.parentElement!;
      const style = getComputedStyle(parent);
      if (style.visibility === 'hidden') continue;
      const zoom = parent.currentCSSZoom ?? 1;
      const text = range.getBoundingClientRect();
      // The range is as tall as the font's tallest glyphs. The line is what the layout uses.
      const height = parseFloat(style.lineHeight) * zoom;
      const top = (text.top + text.bottom - height) / 2;
      // Text cut off with an ellipsis ends where its element does.
      const cut = style.textOverflow === 'ellipsis';
      const right = cut ? Math.min(text.right, parent.getBoundingClientRect().right) : text.right;
      items.push({
        name: walker.currentNode.textContent!,
        size: parseFloat(style.fontSize) * zoom,
        box: new DOMRect(text.left, top, right - text.left, height),
      });
    }
    for (const svg of document.querySelectorAll('main svg')) {
      items.push({ name: 'icon', size: Infinity, box: svg.getBoundingClientRect() });
    }
    return items.map(({ name, size, box }) => ({
      name,
      size,
      left: box.left,
      top: box.top,
      right: box.right,
      bottom: box.bottom,
    }));
  });

async function expectToFit(page: Page) {
  const { width, height } = page.viewportSize()!;
  const scroll = await page.evaluate(() => {
    const { scrollWidth, scrollHeight } = document.documentElement;
    const main = document.querySelector('main')!;
    return [scrollWidth, scrollHeight, main.scrollWidth, main.scrollHeight];
  });
  expect(scroll).toEqual([width, height, width, height]);

  const items = await measure(page);
  expect(items.length).toBeGreaterThan(3);
  for (const [i, a] of items.entries()) {
    expect(a.left, a.name).toBeGreaterThanOrEqual(0);
    expect(a.top, a.name).toBeGreaterThanOrEqual(0);
    expect(a.right, a.name).toBeLessThanOrEqual(width);
    expect(a.bottom, a.name).toBeLessThanOrEqual(height);
    for (const b of items.slice(i + 1)) {
      const apart =
        a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1;
      expect(apart, `"${a.name}" overlaps "${b.name}"`).toBe(true);
    }
  }
}

// The widest text each part has to hold, with every notice showing.
const widest = {
  settings: {
    ...sampleState().settings,
    locationName: 'Grandma and Grandpa’s lake house',
  },
  weather: sampleWeather({
    fetchedAt: '2026-09-30T15:10:00Z',
    current: { temperature: -100, condition: 'storm', isDay: true },
    days: [30, 1, 2, 3, 4].map((day) => ({
      date: `2026-${day === 30 ? '09' : '10'}-${String(day).padStart(2, '0')}`,
      condition: 'storm' as const,
      high: -100,
      low: -100,
      precipitationChance: 100,
    })),
  }),
};
const WIDEST_NOW = Date.parse('2026-09-30T16:48:00Z');

for (const height of [1920, 1800]) {
  test.describe(`at 1080 x ${height}`, () => {
    test.use({ viewport: { width: 1080, height } });

    test('fits the usual dashboard', async ({ page }) => {
      await open(page);
      await expectToFit(page);
    });

    test('fits the widest text and every notice', async ({ page }) => {
      await open(page, widest, WIDEST_NOW);
      await page.route('/api/state', (route) => route.abort());
      await pass(page, minutes(6));
      await expect(page.getByText('Not updating since')).toBeVisible();
      await expect(page.getByText('Updated 11:10 AM')).toBeVisible();
      await expect(page.getByText('Wednesday, September 30')).toBeVisible();
      await expectToFit(page);
    });

    test('fits with text enlarged to 130%', async ({ page }) => {
      await open(page);
      await enlargeText(page, 1.3);
      await expectToFit(page);
    });

    test('fits the widest text and every notice at 130%', async ({ page }) => {
      await open(page, widest, WIDEST_NOW);
      await enlargeText(page, 1.3);
      await page.route('/api/state', (route) => route.abort());
      await pass(page, minutes(6));
      await expect(page.getByText('Not updating since')).toBeVisible();
      await expectToFit(page);
    });

    test('fits without weather', async ({ page }) => {
      await open(page, { weather: null });
      await expect(page.getByText('Weather unavailable')).toBeVisible();
      await expectToFit(page);
    });
  });
}

test('is legible from a distance', async ({ page }) => {
  await open(page, widest, WIDEST_NOW);
  await page.route('/api/state', (route) => route.abort());
  await pass(page, minutes(6));
  await expect(page.getByText('Not updating since')).toBeVisible();
  for (const { name, size } of await measure(page)) {
    const minimum = /^\d+:\d\d$/.test(name)
      ? 160
      : name === '-100°' && size > 100
        ? 56
        : name.includes('Open-Meteo.com')
          ? 20
          : 32;
    expect(size, name).toBeGreaterThanOrEqual(minimum);
  }
  const sizeOf = (selector: string) =>
    page.locator(selector).evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
  expect(await sizeOf('time')).toBeGreaterThanOrEqual(160);
  expect(await sizeOf('[data-testid=temperature]')).toBeGreaterThanOrEqual(56);
});

test('keeps the clock one size when its hour gains a digit', async ({ page }) => {
  await open(page, undefined, Date.parse('2026-12-25T14:59:30Z'));
  await enlargeText(page, 1.3);
  const height = () => page.locator('time').evaluate((time) => time.getBoundingClientRect().height);
  await expect(page.locator('time')).toHaveText('9:59');
  const before = await height();
  await pass(page, minutes(1));
  await expect(page.locator('time')).toHaveText('10:00');
  expect(await height()).toBe(before);
  await expectToFit(page);
});

test('shows the configured time zone on a device set to another', async ({ page }) => {
  await open(page);
  expect(await page.evaluate(() => new Date().getHours())).toBe(0);
  await expect(page.locator('time')).toHaveText('10:42');
  await expect(page.getByText('Friday, December 25')).toBeVisible();
});

test('moves nothing when the connection notice appears and goes', async ({ page }) => {
  await open(page);
  const positions = async () =>
    (await measure(page))
      .filter(({ name }) => !/^\d+:\d\d$|Not updating/.test(name))
      .map(({ name, left, top }) => ({ name, left, top }));
  const before = await positions();

  await page.route('/api/state', (route) => route.abort());
  await pass(page, minutes(6));
  await expect(page.getByText('Not updating since 10:42 AM')).toBeVisible();
  const during = await positions();
  // The notice brings its own icon, and nothing else.
  expect(during).toHaveLength(before.length + 1);
  expect(during).toEqual(expect.arrayContaining(before));

  await page.unroute('/api/state');
  await pass(page, minutes(1));
  await expect(page.getByText(/Not updating/)).toHaveCount(0);
  expect(await positions()).toEqual(before);
});

test('stays on the dashboard when the credit is touched', async ({ page }) => {
  await open(page);
  const address = page.url();
  await page.getByText('Open-Meteo.com').tap();
  await expect(page.locator('time')).toBeVisible();
  expect(page.url()).toBe(address);
});

test('loads nothing from outside the hub', async ({ page, baseURL }) => {
  const outside: string[] = [];
  page.on('request', (request) => {
    if (!request.url().startsWith(baseURL!) && !request.url().startsWith('data:')) {
      outside.push(request.url());
    }
  });
  await open(page);
  expect(outside).toEqual([]);
});

test('really reloads for a new version, once', async ({ page }) => {
  let loads = 0;
  page.on('load', () => loads++);
  await open(page);
  // The page will come back as the old version, because only the reported version is changed here.
  await page.route('/api/state', (route) => route.fulfill({ json: sampleState({ version: 'next' }) }));
  await pass(page, minutes(1));
  await expect.poll(() => loads).toBe(2);
  await expect(page.locator('time')).toBeVisible();
  await pass(page, minutes(5));
  await expect(page.locator('time')).toBeVisible();
  expect(loads).toBe(2);
});
