import { sampleTasks, samplePeople } from '../../src/web/test-data.ts';
import type { Page } from '@playwright/test';
import { expectToFit, measure, open, pass } from './frame.ts';
import { expect, test } from './own-hub.ts';

const start = async (page: Page, undone: string[]) => {
  const listed = sampleTasks().map((task) => ({
    ...task,
    done: !undone.includes(task.name),
    overdueSince: null,
  }));
  await page.route('/api/tasks/**', () => {});
  await open(page, { people: samplePeople(), tasks: { date: '2026-12-25', exist: true, listed } });
  await page.getByRole('button', { name: 'Tasks', exact: true }).tap();
};
const celebration = (page: Page) => page.getByTestId('celebration');
const performance = (page: Page) =>
  celebration(page).locator('[data-performance]').getAttribute('data-performance');
const finish = (page: Page, name: string) => page.getByRole('button', { name }).tap();
/** How many pixels of confetti there are. */
const confetti = (page: Page) =>
  celebration(page).locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    return data.reduce((sum, value, i) => sum + (i % 4 === 3 && value > 0 ? 1 : 0), 0);
  });
const all = ['Take out the trash', 'Make beds', 'Water the plants'];

for (const height of [1920, 1800]) {
  test.describe(`at 1080 x ${height}`, () => {
    test.use({ viewport: { width: 1080, height } });

    test('celebrates a task, and leaves the screen as it was', async ({ page }) => {
      await start(page, all);
      await finish(page, 'Make beds');
      expect(await performance(page)).not.toBe('jumps');
      // The picture is there, and the dog stands on the navigation bar.
      const strip = celebration(page).locator('img');
      await expect.poll(() => strip.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(4512);
      const dog = (await celebration(page).locator('[data-performance]').boundingBox())!;
      const bar = (await page.getByRole('navigation').boundingBox())!;
      expect(Math.abs(dog.y + dog.height - bar.y)).toBeLessThanOrEqual(1);
      await page.clock.runFor(1_000);
      expect(await confetti(page)).toBeGreaterThan(1_000);
      await pass(page, 5_000);
      await expect(celebration(page)).toHaveCount(0);
      await expectToFit(page);
    });

    test('adds confetti for three quick tasks, and ends with the finale', async ({ page }) => {
      await start(page, all);
      await finish(page, all[0]!);
      const first = await performance(page);
      await page.clock.runFor(300);
      await finish(page, all[1]!);
      expect(await performance(page)).toBe(first);
      await page.clock.runFor(300);
      await finish(page, all[2]!);
      expect(await performance(page)).toBe('jumps');
      for (const name of all) {
        await expect(page.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
      }
      await pass(page, 5_000);
      await expect(celebration(page).locator('img')).toBeVisible();
      await pass(page, 5_000);
      await expect(celebration(page)).toHaveCount(0);
      await expectToFit(page);
    });

    test('only shows the dog, still, when less motion is wanted', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await start(page, all);
      await finish(page, 'Make beds');
      await expect(celebration(page).locator('img')).toBeVisible();
      await expect(celebration(page).locator('canvas')).toHaveCount(0);
      expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
      await pass(page, 5_000);
      await expect(celebration(page)).toHaveCount(0);
    });
  });
}

test('lets touches through and moves nothing', async ({ page }) => {
  // Without an answer from the hub, so that only the touches change what is shown.
  await page.route('/api/tasks/**', () => {});
  await open(page, {
    people: samplePeople(),
    tasks: { date: '2026-12-25', exist: true, listed: sampleTasks() },
  });
  await page.getByRole('button', { name: 'Tasks', exact: true }).tap();
  const row = (name: string) => page.getByRole('button', { name });
  const places = async () => (await measure(page)).filter(({ name }) => name === 'Water the plants' || name === 'Tasks');
  const before = await places();
  // Not an overdue one, whose row gets shorter once it is done.
  await row('Make beds').tap();
  const dog = page.getByTestId('celebration').locator('[data-performance]');
  await expect(dog).toBeVisible();
  expect(await places()).toEqual(before);

  // Put the dog right over the row, wherever the list has it.
  const plants = (await row('Water the plants').boundingBox())!;
  await page.addStyleTag({ content: `[data-performance] { bottom: auto !important; top: ${plants.y - 200}px !important }` });
  const over = (await dog.boundingBox())!;
  expect(over.y).toBeLessThan(plants.y);
  expect(over.y + over.height).toBeGreaterThan(plants.y + plants.height);
  await page.touchscreen.tap(over.x + over.width / 2, plants.y + plants.height / 2);
  await expect(row('Water the plants')).toHaveAttribute('aria-pressed', 'true');

  // The confetti covers the navigation bar too.
  await page.getByRole('button', { name: 'Our Week' }).tap();
  await expect(page.getByRole('button', { name: 'Our Week' })).toHaveAttribute('aria-current', 'page');
  await expect(dog).toBeVisible();
  await pass(page, 5_000);
  await expect(page.getByTestId('celebration')).toHaveCount(0);
});
