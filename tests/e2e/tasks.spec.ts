import type { Page } from '@playwright/test';
import type { HubState, ListedTask } from '../../src/shared/api.ts';
import { busyEvents, minutes, sampleTasks, samplePeople } from '../../src/web/test-data.ts';
import { enlargeText, expectToFit, measure, open, pass, widest, WIDEST_NOW } from './frame.ts';
import { change, expect, expectUsable, state, test } from './own-hub.ts';

const longest = 'Bring the empty bottles back to the store and return books';
const people = samplePeople();
const longNames = people.map((person, i) => ({
  ...person,
  name: `Great-Grandmother Wilhelmina ${i}`,
}));
const usual: Partial<HubState> = {
  people,
  tasks: { date: '2026-12-25', exist: true, listed: sampleTasks() },
};
const many = (date: string, overdueSince: string): ListedTask[] =>
  Array.from({ length: 24 }, (_, i) => ({
    id: i + 1,
    name: `${longest} ${i}`,
    personId: (i % 6) + 1,
    partOfDay: ([null, 'morning', 'afternoon', 'evening'] as const)[i % 4]!,
    dueOn: date,
    undated: false,
    overdueSince: i % 3 === 0 ? overdueSince : null,
    done: i % 5 === 4,
  }));
const busy: Partial<HubState> = {
  people,
  events: busyEvents(),
  tasks: { date: '2026-12-25', exist: true, listed: many('2026-12-25', '2026-12-18') },
};
const fullest: Partial<HubState> = {
  ...widest,
  people: longNames,
  tasks: { date: '2026-09-30', exist: true, listed: many('2026-09-30', '2026-09-23') },
};
const openTasks = (page: Page) => page.getByRole('button', { name: 'Tasks', exact: true }).tap();
const rows = (page: Page) => page.locator('li:has(button[aria-pressed])');
const section = (page: Page, name: string) => page.getByRole('region', { name });

for (const height of [1920, 1800]) {
  for (const scale of [1, 1.3]) {
    test.describe(`at 1080 x ${height} with text at ${scale * 100}%`, () => {
      test.use({ viewport: { width: 1080, height } });

      test('fits a usual day on all three screens', async ({ page }) => {
        await open(page, usual);
        await enlargeText(page, scale);
        await expectToFit(page);
        // Three events leave room for all five tasks, or for three with larger text.
        const all = scale === 1;
        expect(await rows(page).count()).toBeGreaterThanOrEqual(all ? 5 : 3);
        await expect(section(page, 'Tasks').getByText(all ? '1 of 5 done' : /^\d more$/)).toBeVisible();
        await openTasks(page);
        await expect(rows(page)).toHaveCount(5);
        await expectToFit(page);
        await page.getByRole('button', { name: 'Our Week' }).tap();
        await expectToFit(page);
      });

      test('shares Home between events and tasks, whole, and counts the rest', async ({ page }) => {
        await open(page, busy);
        await enlargeText(page, scale);
        await expectToFit(page);
        const footer = (await page.getByRole('contentinfo').boundingBox())!;
        for (const [name, total, least] of [
          ['Today', 15, 2],
          ['Tasks', 24, 2],
        ] as const) {
          const listed = section(page, name).getByRole('listitem');
          const count = await listed.count();
          expect(count).toBeGreaterThanOrEqual(least);
          await expect(section(page, name).getByText(`${total - count} more`)).toBeVisible();
          const last = (await listed.last().boundingBox())!;
          expect(last.y + last.height).toBeLessThanOrEqual(footer.y);
        }
        await section(page, 'Tasks').getByRole('button', { name: /more tasks/ }).tap();
        await expect(rows(page)).toHaveCount(24);
      });

      test('fits Home with the longest text, and with a notice', async ({ page }) => {
        await open(page, fullest, WIDEST_NOW);
        await enlargeText(page, scale);
        await expectToFit(page);
        await page.route('/api/state', (route) => route.abort());
        await pass(page, minutes(6));
        await expect(page.getByText('Not updating since')).toBeVisible();
        await expectToFit(page);
      });

      test('scrolls a long list under fixed navigation, with names in full', async ({ page }) => {
        await open(page, fullest, WIDEST_NOW);
        await enlargeText(page, scale);
        await openTasks(page);
        const list = page.getByTestId('tasks');
        const size = await list.evaluate((e) => [e.scrollWidth, e.clientWidth, e.scrollHeight, e.clientHeight]);
        expect(size[0]).toBe(size[1]);
        expect(size[2]).toBeGreaterThan(size[3]!);
        const last = rows(page).last();
        await expect(last).not.toBeInViewport();
        await page.mouse.move(540, 900);
        await page.mouse.wheel(0, 90_000);
        await expect(last).toBeInViewport({ ratio: 0.99 });
        const cut = await rows(page).evaluateAll((all) =>
          all.filter((row) => {
            const name = row.querySelector('button > span:nth-child(2) > span')!;
            return name.scrollWidth > name.clientWidth;
          }).length,
        );
        expect(cut).toBe(0);
      });

      test('has tasks large enough to touch, on both screens', async ({ page }) => {
        await open(page, busy);
        await enlargeText(page, scale);
        const check = async () => {
          for (const button of await page.getByRole('button').all()) {
            const box = (await button.boundingBox())!;
            expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(72);
          }
        };
        await check();
        await openTasks(page);
        await check();
      });
    });
  }
}

test('is legible from a distance', async ({ page }) => {
  await open(page, busy);
  const check = async () => {
    for (const { name, size } of await measure(page)) expect(size, name).toBeGreaterThanOrEqual(32);
  };
  await check();
  await openTasks(page);
  await check();
});

test('moves nothing on Home when a task is touched, or touched again', async ({ page, hub }) => {
  for (const name of ['Beds', 'Dishes', 'Plants']) {
    await change(hub, 'POST', '/api/tasks', { ...task, name });
  }
  await page.goto(hub);
  await expect(rows(page)).toHaveCount(3);
  const places = () =>
    rows(page).evaluateAll((all) => all.map((row) => `${row.textContent} ${row.getBoundingClientRect().y}`));
  const before = await places();
  const beds = page.getByRole('button', { name: 'Beds' });
  await beds.tap();
  await expect(beds).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => (await state(hub)).tasks.listed[0]!.done).toBe(true);
  expect(await places()).toEqual(before);
  await beds.tap();
  await expect(beds).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(async () => (await state(hub)).tasks.listed[0]!.done).toBe(false);
  expect(await places()).toEqual(before);
});

const task = {
  personIds: [],
  turns: null,
  partOfDay: null,
  schedule: { every: 'day' },
  carryOver: false,
};
const add = (page: Page) => page.getByRole('button', { name: 'Add', exact: true });

for (const width of [360, 430]) {
  test.describe(`on a phone ${width} px wide`, () => {
    test.use({ viewport: { width, height: 740 }, isMobile: true, deviceScaleFactor: 3 });

    test('sets up tasks by touch, and checks one off on the display', async ({ page, hub, browser }) => {
      for (const { name, color } of people) await change(hub, 'POST', '/api/people', { name, color });
      const long = 'W'.repeat(30);
      await change(hub, 'POST', '/api/people', { name: long, color: 'pink' });
      await page.goto(`${hub}/manage`);
      await page.getByRole('link', { name: 'Tasks' }).tap();
      await expect(page.getByText('No tasks yet')).toBeVisible();
      await expectUsable(page);
      await page.getByRole('button', { name: 'Add a task' }).tap();
      await page.getByLabel('Name').fill('Feed the dog');
      await page.getByLabel('When').selectOption('Every day');
      await page.getByLabel('Who does it').selectOption('Take turns');
      await add(page).tap();
      await expect(page.getByText('Choose at least two people to take turns.')).toBeVisible();
      await expectUsable(page);
      for (const name of ['Reese', 'Colby', 'Noa', long]) {
        await page.getByRole('button', { name }).tap();
      }
      await page.getByRole('button', { name: long }).tap();
      await expect(page.getByTestId('plan')).toContainText('Reese this week, then Colby, then Noa.');
      await expectUsable(page);
      await add(page).tap();
      await expect(page.getByText('Feed the dog added')).toBeVisible();

      await page.getByRole('button', { name: 'Add a task' }).tap();
      await page.getByLabel('Name').fill('W'.repeat(60));
      await page.getByLabel('Who does it').selectOption(long);
      await page.getByLabel('When').selectOption('On days of the week');
      await add(page).tap();
      await expect(page.getByText('Choose at least one day.')).toBeVisible();
      await page.getByRole('button', { name: 'Wednesday' }).tap();
      await page.getByLabel('Repeat').selectOption('Every 2 weeks');
      await expect(page.getByLabel('First date')).toBeVisible();
      await expectUsable(page);
      await add(page).tap();
      await expect(page.getByRole('listitem')).toHaveCount(2);
      await expectUsable(page);

      await page.getByRole('button', { name: /Edit W/ }).tap();
      await expectUsable(page);
      await page.getByRole('button', { name: 'Remove this task' }).tap();
      await expectUsable(page);
      await page.getByRole('button', { name: 'Remove', exact: true }).tap();
      await expect(page.getByRole('listitem')).toHaveCount(1);

      const frame = await browser.newPage({ viewport: { width: 1080, height: 1920 }, hasTouch: true });
      await frame.goto(hub);
      await openTasks(frame);
      await expect(rows(frame)).toHaveText(['Feed the dogReese']);
      await frame.getByRole('button', { name: /Feed the dog/ }).tap();
      await expect(frame.getByText('All done')).toBeVisible();
      await expect.poll(async () => (await state(hub)).tasks.listed[0]!.done).toBe(true);
      await frame.close();
    });

    test('does the same with only a keyboard', async ({ page, hub }) => {
      for (const { name, color } of people) await change(hub, 'POST', '/api/people', { name, color });
      await page.goto(`${hub}/manage#tasks`);
      const press = async (key: string, times = 1) => {
        for (let i = 0; i < times; i++) await page.keyboard.press(key);
      };
      await page.getByRole('link', { name: 'Calendars' }).focus();
      await press('Tab');
      await expect(page.getByRole('button', { name: 'Add a task' })).toBeFocused();
      await press('Enter');
      await expect(page.getByLabel('Name')).toBeFocused();
      await page.keyboard.type('Dishes');
      await press('Tab');
      await page.keyboard.type('Every d');
      await expect(page.getByLabel('When')).toHaveValue('day');
      // Past the part of the day.
      await press('Tab', 2);
      await page.keyboard.type('Take');
      await expect(page.getByLabel('Who does it')).toHaveValue('turns');
      // Nathan, then Lindsey.
      for (let i = 0; i < 2; i++) {
        await press('Tab');
        await press('Space');
      }
      const second = page.getByRole('button', { name: 'Lindsey' });
      await expect(second).toHaveAttribute('aria-pressed', 'true');
      await expect(second).toHaveCSS('outline-style', 'solid');
      const keep = page.getByRole('radio', { name: 'Keep it as overdue until it’s done' });
      // Past three people and how long turns last.
      await press('Tab', 5);
      await press('ArrowDown');
      await expect(keep).toBeChecked();
      await expect(page.locator('label', { has: keep })).toHaveCSS('outline-style', 'solid');
      await press('Enter');
      await expect(page.getByText('Dishes added')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Add a task' })).toBeFocused();
      await press('Tab');
      await press('Enter');
      await press('End');
      await page.keyboard.type(' again');
      await press('Enter');
      await expect(page.getByRole('button', { name: /^Edit Dishes again/ })).toBeFocused();
    });
  });
}
