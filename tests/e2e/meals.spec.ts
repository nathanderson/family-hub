import type { Page } from '@playwright/test';
import type { HubState, Meal } from '../../src/shared/api.ts';
import { daysFrom } from '../../src/shared/days.ts';
import { busyEvents, sampleState } from '../../src/web/test-data.ts';
import {
  enlargeText,
  expectToFit,
  expectWholeWeek,
  measure,
  open,
  openWeek,
  pass,
  widest,
  WIDEST_NOW,
} from './frame.ts';
import { change, expect, expectUsable, state, test } from './own-hub.ts';

const longest = 'Slow-roasted shoulder of pork with roast potatoes and greens';
const names = [
  'Baked ziti', 'Breakfast for dinner', 'Burgers', 'Burrito bowls', 'Chicken noodle soup',
  'Chicken pot pie', 'Chili', 'Eating out', 'Enchiladas', 'Fish tacos', 'Fried rice',
  'Grilled cheese and soup', 'Grilled chicken', 'Lasagna', 'Leftovers', 'Mac and cheese',
  'Meatballs', 'Pasta bake', 'Pizza', 'Pot roast', 'Quesadillas', 'Ramen', 'Salmon and rice',
  longest, 'Sloppy joes', 'Spaghetti', 'Stir-fry', 'Tacos', 'Teriyaki chicken', 'Turkey sandwiches',
];
const meals: Meal[] = names.map((name, i) => ({ id: i + 1, name }));
const meal = (name: string) => meals.find((meal) => meal.name === name)!;

const everyDay = (first: string, name?: string) =>
  daysFrom(first).map((date, i) => ({ date, meal: name ? meal(name) : meals[i * 3]! }));
const dinnerButton = (page: Page) => page.getByRole('button', { name: /^Dinner/ });

for (const height of [1920, 1800]) {
  for (const scale of [1, 1.3]) {
    test.describe(`at 1080 x ${height} with text at ${scale * 100}%`, () => {
      test.use({ viewport: { width: 1080, height } });

      test('shows seven dinners in the fullest week, without scrolling', async ({ page }) => {
        const dinners = everyDay('2026-09-30', longest);
        await open(page, { ...widest, meals, dinners }, WIDEST_NOW);
        await openWeek(page);
        await enlargeText(page, scale);
        await expectToFit(page);
        await expectWholeWeek(page);
        for (const day of await page.getByRole('region').all()) {
          await expect(day.getByTestId('dinner')).toBeInViewport({ ratio: 1 });
          const rows = await day.getByRole('listitem').count();
          await expect(day.getByText(`${10 - rows + 1} more`)).toBeVisible();
        }
      });

      test('shows today’s dinner on the busiest Home, whole, and counts the rest', async ({ page }) => {
        const listed = Array.from({ length: 24 }, (_, i) => ({
          id: i + 1,
          name: `${longest} ${i}`,
          personId: null,
          partOfDay: 'evening' as const,
          dueOn: '2026-09-30',
          undated: false,
          overdueSince: null,
          done: false,
        }));
        const tasks = { date: '2026-09-30', exist: true, listed };
        const dinners = everyDay('2026-09-30', longest);
        await open(page, { ...widest, meals, dinners, tasks }, WIDEST_NOW);
        await enlargeText(page, scale);
        await expectToFit(page);
        await expect(page.getByTestId('dinner')).toBeInViewport({ ratio: 1 });
        const footer = (await page.getByRole('contentinfo').boundingBox())!;
        for (const [name, total] of [['Today', 10], ['Tasks', 24]] as const) {
          const section = page.getByRole('region', { name });
          const rows = section.getByRole('listitem');
          const count = await rows.count();
          expect(count).toBeGreaterThanOrEqual(1);
          await expect(section.getByText(`${total - count} more`)).toBeVisible();
          const last = (await rows.last().boundingBox())!;
          expect(last.y + last.height).toBeLessThanOrEqual(footer.y);
        }
      });

      test('makes room on a full Home when a dinner is planned, and takes it back', async ({ page }) => {
        let dinners: HubState['dinners'] = [];
        await open(page, { events: busyEvents() });
        await page.route('/api/state', async (route) => {
          const { version } = (await (await route.fetch()).json()) as HubState;
          await route.fulfill({ json: sampleState({ version, events: busyEvents(), dinners }) });
        });
        await enlargeText(page, scale);
        const footer = (await page.getByRole('contentinfo').boundingBox())!;
        const events = page.getByRole('listitem');
        const before = await events.count();
        dinners = everyDay('2026-12-25');
        await pass(page, 60_000);
        const dinner = page.getByTestId('dinner');
        await expect(dinner).toBeVisible();
        await expectToFit(page);
        const box = (await dinner.boundingBox())!;
        expect(box.y + box.height).toBeLessThanOrEqual(footer.y);
        expect(await events.count()).toBeLessThan(before);
        dinners = [];
        await pass(page, 60_000);
        await expect(dinner).toHaveCount(0);
        await expect(events).toHaveCount(before);
      });

      test('lines the dinner up with the events on Home', async ({ page }) => {
        await open(page, { meals, dinners: everyDay('2026-12-25') });
        await enlargeText(page, scale);
        const left = (name: string) =>
          page.getByText(name, { exact: true }).evaluate((e) => e.getBoundingClientRect().left);
        expect(await left(meals[0]!.name)).toBeCloseTo(await left('Flight to Denver'), 0);
        for (const { name, size } of await measure(page)) expect(size, name).toBeGreaterThanOrEqual(32);
      });

      test('keeps days as they were in a week with only dinners', async ({ page }) => {
        await open(page, { events: [], meals, dinners: everyDay('2026-12-25') });
        await openWeek(page);
        await enlargeText(page, scale);
        await expectToFit(page);
        await expectWholeWeek(page);
        await expect(page.getByText('Nothing planned')).toHaveCount(0);
        const heights = await page
          .getByRole('region')
          .evaluateAll((days) => days.map((day) => Math.round(day.getBoundingClientRect().height)));
        expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(1);
      });

      test('fits an opened day with the longest name, and one without a dinner', async ({ page }) => {
        await open(page, { meals, dinners: [{ date: '2026-12-25', meal: meal(longest) }] });
        await enlargeText(page, scale);
        for (const [day, text] of [['Today', longest], ['Sunday', 'Not planned']] as const) {
          await openWeek(page);
          await page.getByRole('button', { name: `Open ${day}` }).tap();
          await expect(dinnerButton(page)).toContainText(text);
          await expectToFit(page);
          expect((await dinnerButton(page).boundingBox())!.height).toBeGreaterThanOrEqual(72);
        }
      });

      test('scrolls a long list under fixed controls, all large enough to touch', async ({ page }) => {
        await open(page, { meals, dinners: [{ date: '2026-12-25', meal: meal('Tacos') }] });
        await enlargeText(page, scale);
        await openWeek(page);
        await page.getByRole('button', { name: 'Open Today' }).tap();
        await dinnerButton(page).tap();
        const fixed = [
          page.getByRole('button', { name: 'Back to Today' }),
          page.getByRole('button', { name: 'No dinner planned' }),
          page.getByRole('navigation'),
        ];
        const places = () => Promise.all(fixed.map((control) => control.boundingBox()));
        const before = await places();
        const last = page.getByRole('button', { name: 'Turkey sandwiches' });
        await expect(last).not.toBeInViewport({ ratio: 1 });
        await page.mouse.move(540, 1200);
        await page.mouse.wheel(0, 9000);
        await expect(last).toBeInViewport({ ratio: 1 });
        expect(await places()).toEqual(before);
        const bar = before[2]!;
        const { y, height: tall } = (await last.boundingBox())!;
        expect(y + tall).toBeLessThanOrEqual(bar.y);

        // Every meal is whole inside its own button, and no button is over another.
        const buttons = await page.getByTestId('meals').getByRole('button').evaluateAll((all) =>
          all.map((button) => {
            const { x, y, width, height } = button.getBoundingClientRect();
            const { scrollWidth, clientWidth, scrollHeight, clientHeight } = button;
            const whole = scrollWidth <= clientWidth && scrollHeight <= clientHeight;
            return { x, y, width, height, whole };
          }),
        );
        expect(buttons).toHaveLength(names.length);
        for (const [i, a] of buttons.entries()) {
          expect(a.whole, names[i]).toBe(true);
          expect(Math.min(a.width, a.height)).toBeGreaterThanOrEqual(72);
          for (const b of buttons.slice(i + 1)) {
            expect(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y).toBe(true);
          }
        }
      });

      test('fits the choices without any meals', async ({ page }) => {
        await open(page);
        await enlargeText(page, scale);
        await openWeek(page);
        await page.getByRole('button', { name: 'Open Today' }).tap();
        await dinnerButton(page).tap();
        await expect(page.getByText('http://family-hub.local')).toBeVisible();
        await expectToFit(page);
        for (const { name, size } of await measure(page)) expect(size, name).toBeGreaterThanOrEqual(32);
      });
    });
  }
}

test('refuses a change from another website', async ({ page, hub, baseURL }) => {
  // Another port of this computer is another website to a browser.
  await page.goto(`${baseURL}/manage`);
  const result = await page.evaluate(async (hub) => {
    // The kind of request that a browser sends without asking the hub first.
    await fetch(`${hub}/api/meals`, { method: 'POST', mode: 'no-cors', body: '{"name":"Spam"}' });
    return fetch(`${hub}/api/meals/1`, { method: 'DELETE' }).then(() => 'sent', () => 'refused');
  }, hub);
  expect(result).toBe('refused');
  expect((await state(hub)).meals).toEqual([]);
});

test('says on the display when a dinner was not saved', async ({ page, hub }) => {
  await change(hub, 'POST', '/api/meals', { name: 'Tacos' });
  await page.goto(hub);
  await openWeek(page);
  await page.getByRole('button', { name: 'Open Today' }).tap();
  await dinnerButton(page).tap();
  await page.route('**/api/dinners/*', (route) => route.abort());
  await page.getByRole('button', { name: 'Tacos' }).tap();
  await expect(page.getByText('Dinner was not saved. Try again.')).toBeVisible();
  await expect(dinnerButton(page)).toContainText('Not planned');
  await expectToFit(page);
});

for (const width of [360, 430]) {
  test.describe(`on a phone ${width} px wide`, () => {
    test.use({ viewport: { width, height: 740 }, isMobile: true, deviceScaleFactor: 3 });

    test('adds, renames and removes meals by touch, then plans one on the display', async ({ page, hub, browser }) => {
      await page.goto(`${hub}/manage`);
      await expect(page.getByText('No meals yet')).toBeVisible();
      await expectUsable(page);
      for (const name of ['Tacoes', 'x'.repeat(60), longest]) {
        await page.getByLabel('Add a meal').fill(name);
        await page.getByRole('button', { name: 'Add', exact: true }).tap();
        await expect(page.getByText(`${name} added`)).toBeVisible();
        await expectUsable(page);
      }
      await page.getByLabel('Add a meal').fill('tacoes');
      await page.getByRole('button', { name: 'Add', exact: true }).tap();
      await expect(page.getByText('Tacoes is already in the list.')).toBeVisible();
      await expectUsable(page);

      await page.getByRole('button', { name: `Edit ${'x'.repeat(60)}` }).tap();
      await expectUsable(page);
      await page.getByRole('button', { name: 'Remove from the list' }).tap();
      await expectUsable(page);
      await page.getByRole('button', { name: 'Remove', exact: true }).tap();
      await page.getByRole('button', { name: 'Edit Tacoes' }).tap();
      await page.getByLabel('Name').fill('Tacos');
      await page.getByRole('button', { name: 'Save' }).tap();
      await expect(page.getByText('Tacoes is now Tacos')).toBeVisible();
      await expect(page.getByRole('listitem')).toHaveText([longest, 'Tacos']);

      const frame = await browser.newPage({ viewport: { width: 1080, height: 1920 }, hasTouch: true });
      await frame.goto(hub);
      await openWeek(frame);
      await frame.getByRole('button', { name: 'Open Today' }).tap();
      await dinnerButton(frame).tap();
      await frame.getByRole('button', { name: 'Tacos' }).tap();
      await expect(dinnerButton(frame)).toContainText('Tacos');
      await expect.poll(async () => (await state(hub)).dinners.map(({ meal }) => meal.name)).toEqual(['Tacos']);
      await openWeek(frame);
      await expect(frame.getByRole('region', { name: /Today/ })).toContainText('DinnerTacos');
      await frame.close();
    });

    test('does the same with only a keyboard', async ({ page, hub }) => {
      await page.goto(`${hub}/manage`);
      await expect(page.getByLabel('Add a meal')).toBeVisible();
      // Past the four sections.
      for (let i = 0; i < 5; i++) await page.keyboard.press('Tab');
      await expect(page.getByLabel('Add a meal')).toBeFocused();
      for (const name of ['Chili', 'Tacos']) {
        await page.keyboard.type(name);
        await page.keyboard.press('Enter');
        await expect(page.getByText(`${name} added`)).toBeVisible();
      }
      // Past the Add button.
      for (let i = 0; i < 2; i++) await page.keyboard.press('Tab');
      const chili = page.getByRole('button', { name: 'Edit Chili' });
      await expect(chili).toBeFocused();
      await expect(chili).toHaveCSS('outline-style', 'solid');
      await page.keyboard.press('Enter');
      await expect(page.getByLabel('Name')).toBeFocused();
      await page.keyboard.press('End');
      await page.keyboard.type(' dogs');
      await page.keyboard.press('Enter');
      const renamed = page.getByRole('button', { name: 'Edit Chili dogs' });
      await expect(renamed).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.getByLabel('Name')).toBeFocused();
      for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
      await expect(page.getByRole('button', { name: 'Remove from the list' })).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.getByText('Remove Chili dogs from the list?')).toBeFocused();
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await expect(page.getByRole('heading', { name: 'Meals' })).toBeFocused();
      await expect(page.getByRole('listitem')).toHaveText(['Tacos']);
    });
  });
}
