/** Opens the display as the frame does, and measures it. */
import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';
import type { HubState } from '../../src/shared/api.ts';
import { NOW, sampleState, sampleWeather } from '../../src/web/test-data.ts';

// The frame has Roboto and this computer may not, so the tests bring the same font.
const roboto = readFileSync(
  'node_modules/@fontsource/roboto/files/roboto-latin-500-normal.woff2',
).toString('base64');

/**
 * Enlarges text the way the kiosk does when Android's font size setting is raised: font sizes and
 * line heights grow, and nothing else does. The frame arrived with this at 130%.
 */
export async function enlargeText(page: Page, scale: number) {
  await page.evaluate((scale) => {
    const root = document.documentElement;
    for (const name of getComputedStyle(root)) {
      if (!name.startsWith('--text-')) continue;
      const font = getComputedStyle(root).getPropertyValue(name);
      root.style.setProperty(name, font.replace(/([\d.]+)px/g, (_, px) => `${px * scale}px`));
    }
  }, scale);
  // The display measures itself again when text changes size. The page's own timers are faked, so
  // this waits from outside until nothing moves.
  let before = '';
  await expect(async () => {
    const last = before;
    before = JSON.stringify(await measure(page));
    expect(before).toBe(last);
  }).toPass({ intervals: [50] });
}

export async function open(page: Page, changes?: Partial<HubState>, now = NOW) {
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
export async function pass(page: Page, ms: number) {
  for (let done = 0; done < ms; done += 5_000) {
    await page.clock.runFor(5_000);
    await page.waitForTimeout(15);
  }
}

/** Every piece of text and every icon, with where it is and how large its text is. */
export const measure = (page: Page) =>
  page.evaluate(() => {
    const items: { name: string; size: number; box: DOMRect }[] = [];
    const walker = document.createTreeWalker(document.querySelector('#root')!, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      const parent = walker.currentNode.parentElement!;
      const style = getComputedStyle(parent);
      if (style.visibility === 'hidden') continue;
      const zoom = parent.currentCSSZoom ?? 1;
      const line = parent.closest('li');
      const height = parseFloat(style.lineHeight) * zoom;
      // One for each line, because text can start in the middle of one and go on below.
      const lines = new Map<number, DOMRect>();
      for (const part of range.getClientRects()) {
        // Text cut off with an ellipsis has two parts on its line, one within the other.
        const known = lines.get(part.top);
        if (!known || part.width > known.width) lines.set(part.top, part);
      }
      for (const text of lines.values()) {
        // It is as tall as the font's tallest glyphs. The line is what the layout uses.
        const top = (text.top + text.bottom - height) / 2;
        // Text cut off with an ellipsis ends where its element does.
        const cut = [parent, parent.parentElement!].find(
          (element) => getComputedStyle(element).textOverflow === 'ellipsis',
        );
        const right = Math.min(text.right, cut?.getBoundingClientRect().right ?? Infinity);
        if (right <= text.left) continue;
        // Words that did not fit on an event's line are below it, out of sight.
        if (line && text.top >= line.getBoundingClientRect().bottom - 1) continue;
        items.push({
          name: walker.currentNode.textContent!,
          size: parseFloat(style.fontSize) * zoom,
          box: new DOMRect(text.left, top, right - text.left, height),
        });
      }
    }
    for (const svg of document.querySelectorAll('#root svg')) {
      if (getComputedStyle(svg).visibility === 'hidden') continue;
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

export async function expectToFit(page: Page) {
  const { width, height } = page.viewportSize()!;
  const scroll = await page.evaluate(() => {
    const { scrollWidth, scrollHeight } = document.documentElement;
    const main = document.querySelector('#root > div')!;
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
export const long = 'Quarterfinal against the Northwestern Lakeside Regional Thunderbirds';
export const widest = {
  settings: {
    ...sampleState().settings,
    locationName: 'Grandma and Grandpa’s lake house',
  },
  weather: sampleWeather({
    fetchedAt: '2026-09-30T15:10:00Z',
    current: {
      temperature: -100,
      condition: 'storm',
      isDay: true,
      feelsLike: -100,
      humidity: 100,
      wind: 188,
    },
    days: [30, 1, 2, 3, 4, 5, 6].map((day) => ({
      date: `2026-${day === 30 ? '09' : '10'}-${String(day).padStart(2, '0')}`,
      condition: 'storm' as const,
      high: -100,
      low: -100,
      precipitationChance: 100,
      sunrise: '2026-09-30T14:48:00Z',
      sunset: '2026-10-01T02:48:00Z',
      uvIndex: 11,
    })),
    hours: Array.from({ length: 24 }, (_, i) => ({
      time: new Date(Date.parse('2026-09-30T15:00:00Z') + i * 3_600_000).toISOString(),
      condition: 'storm' as const,
      isDay: true,
      temperature: -100,
      precipitationChance: 100,
    })),
  }),
  calendars: [
    { name: 'Out of date', lastUpdated: '2026-09-23T15:58:00Z' },
    { name: `The ${long} calendar`, lastUpdated: null },
  ],
  events: Array.from({ length: 70 }, (_, i) => {
    const day = Math.floor(i / 10);
    const time = (minutes: string) =>
      new Date(Date.parse(`2026-09-30T22:${minutes}-04:00`) + day * 86_400_000).toISOString();
    return {
      id: String(i),
      calendar: i % 2,
      title: long,
      place: `${long} stadium`,
      allDay: false,
      start: time('00'),
      end: time('30'),
      people: [],
    };
  }),
};
export const WIDEST_NOW = Date.parse('2026-09-30T16:48:00Z');

export const openWeek = (page: Page) => page.getByRole('button', { name: 'Our Week', exact: true }).tap();
export const openAbout = (page: Page) => page.getByRole('button', { name: 'About Family Hub' }).tap();
export const openWeather = (page: Page) =>
  page.getByRole('button', { name: 'More about the weather' }).tap();
export const rowsIn = (page: Page, day: RegExp) => page.getByRole('region', { name: day }).getByRole('listitem');

/** Every day whole, none over another, and all of them above the footer. */
export async function expectWholeWeek(page: Page) {
  const footer = (await page.getByRole('contentinfo').boundingBox())!;
  const days = await page.getByRole('region').all();
  expect(days).toHaveLength(7);
  let end = 0;
  for (const day of days) {
    const box = (await day.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(end - 1);
    expect(box.height).toBeGreaterThanOrEqual(72);
    end = box.y + box.height;
    const rows = [...(await day.getByRole('listitem').all()), ...(await day.getByTestId('dinner').all())];
    for (const row of rows) {
      const { y, height } = (await row.boundingBox())!;
      expect(y + height).toBeLessThanOrEqual(end);
    }
  }
  expect(end).toBeLessThanOrEqual(footer.y + 1);
}
