import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type { HubState } from '../../src/shared/api.ts';
import { busyEvents, minutes, NOW, sampleState, sampleWeather } from '../../src/web/test-data.ts';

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
  // The display measures itself again when text changes size. The page's own timers are faked, so
  // this waits from outside until nothing moves.
  let before = '';
  await expect(async () => {
    const last = before;
    before = JSON.stringify(await measure(page));
    expect(before).toBe(last);
  }).toPass({ intervals: [50] });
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
    const walker = document.createTreeWalker(document.querySelector('#root')!, NodeFilter.SHOW_TEXT);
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
      const cut = [parent, parent.parentElement!].find(
        (element) => getComputedStyle(element).textOverflow === 'ellipsis',
      );
      const right = Math.min(text.right, cut?.getBoundingClientRect().right ?? Infinity);
      if (right <= text.left) continue;
      // Words that did not fit on an event's line are below it, out of sight.
      const line = parent.closest('li');
      if (line && text.top >= line.getBoundingClientRect().bottom - 1) continue;
      items.push({
        name: walker.currentNode.textContent!,
        size: parseFloat(style.fontSize) * zoom,
        box: new DOMRect(text.left, top, right - text.left, height),
      });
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

async function expectToFit(page: Page) {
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
const long = 'Quarterfinal against the Northwestern Lakeside Regional Thunderbirds';
const widest = {
  settings: {
    ...sampleState().settings,
    locationName: 'Grandma and Grandpa’s lake house',
  },
  weather: sampleWeather({
    fetchedAt: '2026-09-30T15:10:00Z',
    current: { temperature: -100, condition: 'storm', isDay: true },
    days: [30, 1, 2, 3, 4, 5, 6].map((day) => ({
      date: `2026-${day === 30 ? '09' : '10'}-${String(day).padStart(2, '0')}`,
      condition: 'storm' as const,
      high: -100,
      low: -100,
      precipitationChance: 100,
    })),
  }),
  calendars: [
    { name: 'Out of date', color: 'pink' as const, lastUpdated: '2026-09-23T15:58:00Z' },
    { name: `The ${long} calendar`, color: 'coral' as const, lastUpdated: null },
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
    };
  }),
};
const WIDEST_NOW = Date.parse('2026-09-30T16:48:00Z');

const openWeek = (page: Page) => page.getByRole('button', { name: 'Our Week', exact: true }).tap();
const openAbout = (page: Page) => page.getByRole('button', { name: 'About Family Hub' }).tap();
const rowsIn = (page: Page, day: RegExp) => page.getByRole('region', { name: day }).getByRole('listitem');

/** Every day whole, none over another, and all of them above the footer. */
async function expectWholeWeek(page: Page) {
  const footer = (await page.getByRole('contentinfo').boundingBox())!;
  const days = await page.getByRole('region').all();
  expect(days).toHaveLength(7);
  let end = 0;
  for (const day of days) {
    const box = (await day.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(end - 1);
    expect(box.height).toBeGreaterThanOrEqual(72);
    end = box.y + box.height;
    for (const row of await day.getByRole('listitem').all()) {
      const { y, height } = (await row.boundingBox())!;
      expect(y + height).toBeLessThanOrEqual(end);
    }
  }
  expect(end).toBeLessThanOrEqual(footer.y + 1);
}

for (const height of [1920, 1800]) {
  for (const scale of [1, 1.3]) {
    test.describe(`at 1080 x ${height} with text at ${scale * 100}%`, () => {
      test.use({ viewport: { width: 1080, height } });
      // Too many for a day to keep its details, and few enough for one line each.
      const visits = scale === 1 ? 9 : 5;

      test('fits the usual home screen', async ({ page }) => {
        await open(page);
        await enlargeText(page, scale);
        await expectToFit(page);
        await expect(page.getByRole('listitem')).toHaveCount(3);
      });

      test('fits the busiest home screen, with the longest text and notice', async ({ page }) => {
        await open(page, widest, WIDEST_NOW);
        await enlargeText(page, scale);
        await expect(page.getByText('Calendar out of date')).toBeVisible();
        await expectToFit(page);
        await page.route('/api/state', (route) => route.abort());
        await pass(page, minutes(6));
        await expect(page.getByText('Not updating since')).toBeVisible();
        await expect(page.getByText('Updated 11:10 AM')).toBeVisible();
        await expect(page.getByText('Wednesday, September 30')).toBeVisible();
        await expectToFit(page);
      });

      test('shows as many events as fit, whole, and counts the rest', async ({ page }) => {
        await open(page, { events: busyEvents() });
        await enlargeText(page, scale);
        await expectToFit(page);
        const rows = await page.getByRole('listitem').count();
        expect(rows).toBeGreaterThanOrEqual(4);
        const more = page.getByRole('button', { name: `${15 - rows} more today` });
        const button = (await more.boundingBox())!;
        const footer = (await page.getByRole('contentinfo').boundingBox())!;
        const row = (await page.getByRole('listitem').first().boundingBox())!;
        expect(button.y + button.height).toBeLessThanOrEqual(footer.y);
        // Another row would not have fitted.
        expect(button.y + button.height + row.height + 24).toBeGreaterThan(footer.y);
        await more.tap();
        await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible();
        await expect(page.getByRole('listitem')).toHaveCount(16);
      });

      test('fits without weather', async ({ page }) => {
        await open(page, { weather: null });
        await enlargeText(page, scale);
        await expect(page.getByText('Weather unavailable')).toBeVisible();
        await expectToFit(page);
        await openWeek(page);
        await expectToFit(page);
        await expectWholeWeek(page);
      });

      test('fits a quiet week, with days of equal height', async ({ page }) => {
        await open(page, { events: [] });
        await enlargeText(page, scale);
        await openWeek(page);
        await expect(page.getByText('Nothing planned')).toHaveCount(7);
        await expectToFit(page);
        await expectWholeWeek(page);
        const heights = await page
          .getByRole('region')
          .evaluateAll((days) => days.map((day) => Math.round(day.getBoundingClientRect().height)));
        expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(1);
      });

      test('shows a usual week with end times and places', async ({ page }) => {
        await open(page);
        await openWeek(page);
        await enlargeText(page, scale);
        await expectToFit(page);
        await expectWholeWeek(page);
        await expect(rowsIn(page, /Today/)).toHaveCount(4);
        await expect(page.getByText('to 6:00 PM')).toBeVisible();
        await expect(page.getByText('Grandma’s house')).toBeVisible();
      });

      test('fits the fullest week without scrolling, and counts what is hidden', async ({ page }) => {
        await open(page, widest, WIDEST_NOW);
        await openWeek(page);
        await enlargeText(page, scale);
        await expect(page.getByText('Out of date was last updated on Sep 23')).toBeVisible();
        await expectToFit(page);
        await expectWholeWeek(page);
        for (const day of await page.getByRole('region').all()) {
          const rows = await day.getByRole('listitem').count();
          expect(rows).toBeGreaterThanOrEqual(2);
          await expect(day.getByText(`${10 - rows + 1} more`)).toBeVisible();
        }
      });

      test('makes room for a full day by putting events on one line', async ({ page }) => {
        await open(page, { events: busyEvents(visits) });
        await openWeek(page);
        await enlargeText(page, scale);
        await expectToFit(page);
        await expectWholeWeek(page);
        await expect(page.getByText('to 6:00 PM')).toHaveCount(0);
        // The other days have room to keep their details.
        await expect(page.getByText('to 10:30 AM')).toBeVisible();
        await expect(page.getByText('to 5:00 PM')).toBeVisible();
        await expect(rowsIn(page, /Today/)).toHaveCount(4 + visits);
      });

      test('gives a long title the whole line, and never cuts the calendar name', async ({ page }) => {
        const events = busyEvents(visits).map((event, i) =>
          event.title === 'Visit 1' ? { ...event, title: long } : { ...event, id: String(i) },
        );
        await open(page, { events });
        await openWeek(page);
        await enlargeText(page, scale);
        await expectWholeWeek(page);
        const parts = (title: string) =>
          rowsIn(page, /Today/).filter({ hasText: title }).evaluate((row) => {
            const [title, name] = [...row.lastElementChild!.children].map((e) => e.getBoundingClientRect());
            const { right, bottom } = row.lastElementChild!.getBoundingClientRect();
            return { unused: right - title!.right, nameShown: name!.top < bottom, nameRight: name!.right, right };
          });
        const cut = await parts(long);
        expect(cut.unused).toBeLessThan(1);
        expect(cut.nameShown).toBe(false);
        const usual = await parts('Breakfast');
        expect(usual.nameShown).toBe(true);
        expect(usual.nameRight).toBeLessThanOrEqual(usual.right);
      });

      test('scrolls a full day under fixed navigation, with nothing cut off', async ({ page }) => {
        await open(page, widest, WIDEST_NOW);
        await enlargeText(page, scale);
        await openWeek(page);
        await page.getByRole('button', { name: 'Open Thursday' }).tap();
        const events = page.getByTestId('events');
        const size = await events.evaluate((e) => [e.scrollWidth, e.clientWidth, e.scrollHeight, e.clientHeight]);
        expect(size[0]).toBe(size[1]);
        expect(size[2]).toBeGreaterThan(size[3]!);
        const bar = await page.getByRole('navigation').boundingBox();
        const last = page.getByRole('listitem').last();
        await expect(last).not.toBeInViewport();
        await page.mouse.move(540, 900);
        await page.mouse.wheel(0, 9000);
        await expect(last).toBeInViewport({ ratio: 1 });
        expect(await page.getByRole('navigation').boundingBox()).toEqual(bar);
        for (const { name, left, right } of await measure(page)) {
          expect(left, name).toBeGreaterThanOrEqual(0);
          expect(right, name).toBeLessThanOrEqual(1080);
        }
      });

      test('has controls large enough to touch', async ({ page }) => {
        await open(page, { events: busyEvents() });
        await enlargeText(page, scale);
        const check = async (count: number) => {
          await expect(page.getByRole('button')).toHaveCount(count);
          for (const button of await page.getByRole('button').all()) {
            const box = (await button.boundingBox())!;
            expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(72);
            expect(box.y + box.height).toBeLessThanOrEqual(height);
          }
        };
        await check(4);
        await openWeek(page);
        await check(10);
        await page.getByRole('button', { name: 'Open Today' }).tap();
        await check(4);
        await openAbout(page);
        await check(3);
      });

      test('fits the About screen, with and without a notice', async ({ page }) => {
        await open(page, widest, WIDEST_NOW);
        await openAbout(page);
        await enlargeText(page, scale);
        await expectToFit(page);
        await page.getByRole('navigation').getByRole('button', { name: 'Home' }).tap();
        await page.route('/api/state', (route) => route.abort());
        await pass(page, minutes(6));
        await openAbout(page);
        await expect(page.getByText('Not updating since')).toBeVisible();
        await expectToFit(page);
      });

      test('fills the display with the hidden picture, whole', async ({ page }) => {
        await open(page);
        await openAbout(page);
        // Playwright's browser cannot decode this kind of sound, so this checks only that it arrives.
        const sound = page.waitForResponse(/eddy-hi.*\.m4a$/);
        await page.getByRole('button', { name: 'Open the picture' }).tap();
        expect((await sound).ok()).toBe(true);
        expect((await sound).headers()['content-type']).toContain('audio/');
        const picture = page.getByTestId('picture');
        expect(await picture.boundingBox()).toEqual({ x: 0, y: 0, width: 1080, height });
        await expect(picture).toHaveCSS('background-color', 'rgb(255, 255, 255)');
        const lines = await picture.locator('path').evaluateAll((paths) =>
          paths.map((path) => {
            const { left, top, right, bottom } = path.getBoundingClientRect();
            return { left, top, right, bottom };
          }),
        );
        const left = Math.min(...lines.map((line) => line.left));
        const right = Math.max(...lines.map((line) => line.right));
        const top = Math.min(...lines.map((line) => line.top));
        const bottom = Math.max(...lines.map((line) => line.bottom));
        // The lines are up to 120 px thick, and half of that is outside these.
        expect(left).toBeGreaterThanOrEqual(60);
        expect(right).toBeLessThanOrEqual(1020);
        expect(top).toBeGreaterThanOrEqual(60);
        expect(bottom).toBeLessThanOrEqual(height - 60);
        expect(right - left).toBeGreaterThan(800);
        expect((bottom - top) / (right - left)).toBeCloseTo((319 - 27) / (273 - 83), 1);
        // It covers the navigation bar too, so touching there closes it and goes nowhere.
        await page.touchscreen.tap(270, height - 60);
        await expect(page.getByTestId('picture')).toHaveCount(0);
        await expect(page.getByRole('heading', { name: 'About Family Hub' })).toBeVisible();
      });
    });
  }
}

test('is legible from a distance, and up close on Our Week', async ({ page }) => {
  await open(page, widest, WIDEST_NOW);
  const check = async (smallest: number) => {
    for (const { name, size } of await measure(page)) {
      const minimum = /^\d+:\d\d$/.test(name) ? 160 : smallest;
      expect(size, name).toBeGreaterThanOrEqual(minimum);
    }
  };
  await check(32);
  const temperature = page.getByTestId('temperature');
  expect(
    await temperature.evaluate((element) => parseFloat(getComputedStyle(element).fontSize)),
  ).toBeGreaterThanOrEqual(56);
  await openWeek(page);
  await check(24);
  await page.getByRole('button', { name: 'Open Today' }).tap();
  await check(32);
  await openAbout(page);
  await check(24);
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

test('stays on About when its addresses are touched', async ({ page }) => {
  await open(page);
  const address = page.url();
  await openAbout(page);
  for (const text of ['Open-Meteo.com', 'creativecommons.org', 'github.com']) {
    await page.getByText(text).tap();
  }
  await page.getByRole('img', { name: /QR code/ }).tap();
  await expect(page.getByRole('heading', { name: 'About Family Hub' })).toBeVisible();
  expect(page.url()).toBe(address);
});

test('serves the notices of the libraries in the display', async ({ request }) => {
  const response = await request.get('/assets/licenses.md');
  expect(response.ok()).toBe(true);
  const text = await response.text();
  for (const name of ['react', 'react-dom', 'scheduler']) expect(text).toMatch(new RegExp(`^## ${name} `, 'm'));
  expect(text).toContain('Copyright (c) Meta Platforms, Inc. and affiliates.');
  expect(text).toContain('Permission is hereby granted, free of charge');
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
