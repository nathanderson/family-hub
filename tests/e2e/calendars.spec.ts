import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Page } from '@playwright/test';
import { enlargeText, expectToFit, open, openWeek, pass } from './frame.ts';
import { expect, expectUsable, test as base } from './own-hub.ts';

const longest = 'W'.repeat(40);

/** Serves two calendars, each with an event that lasts from yesterday until after tomorrow. */
const test = base.extend<{ site: string }>({
  site: async ({}, use) => {
    const day = (offset: number) =>
      new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10).replaceAll('-', '');
    const calendar = (name: string, title: string) =>
      `BEGIN:VCALENDAR\r\nX-WR-CALNAME:${name}\r\nBEGIN:VEVENT\r\nUID:1\r\nSUMMARY:${title}\r\n` +
      `DTSTART;VALUE=DATE:${day(-1)}\r\nDTEND;VALUE=DATE:${day(3)}\r\nEND:VEVENT\r\nEND:VCALENDAR`;
    const pages: Record<string, string> = {
      '/secret-chess.ics': calendar('City Chess Club', 'Chess camp'),
      '/secret-swim.ics': calendar(longest, 'Swim meet'),
      '/': '<html>Welcome</html>',
    };
    const server = createServer(({ url }, response) => {
      response.statusCode = pages[url!] ? 200 : 404;
      response.end(pages[url!]);
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    await use(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
    await new Promise((done) => server.close(done));
  },
});

for (const height of [1920, 1800]) {
  for (const scale of [1, 1.3]) {
    test(`fits where to add calendars at 1080 x ${height} with text at ${scale * 100}%`, async ({ page }) => {
      await page.setViewportSize({ width: 1080, height });
      const manageUrl = 'http://the-family-computer-in-the-kitchen.local:8080/manage';
      await open(page, { calendars: [], events: [], manageUrl });
      await enlargeText(page, scale);
      await expect(page.getByText(manageUrl)).toBeVisible();
      await expectToFit(page);
      await openWeek(page);
      await enlargeText(page, scale);
      await expect(page.getByText(manageUrl)).toBeVisible();
      await expectToFit(page);
    });
  }
}

for (const width of [360, 430]) {
  test.describe(`on a phone ${width} px wide`, () => {
    test.use({ viewport: { width, height: 740 }, isMobile: true, deviceScaleFactor: 3 });
    const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

    test('manages calendars by touch, and the display follows', async ({ page, hub, site, browser }) => {
      const frame = await browser.newPage({ viewport: { width: 1080, height: 1920 }, hasTouch: true });
      await frame.clock.install();
      await frame.goto(hub);
      const today = frame.getByRole('region', { name: 'Today' });
      await expect(today).toBeVisible();
      /** Within a minute, and without loading the display again. */
      const follow = () => pass(frame, 60_000);

      await page.goto(`${hub}/manage#calendars`);
      await expectUsable(page);
      const address = page.getByLabel('Add a calendar by its address');
      await address.fill(site);
      await button(page, 'Continue').tap();
      await expect(page.getByRole('alert')).toContainText('doesn’t lead to a calendar');
      await expectUsable(page);
      await address.fill(`${site}/secret-chess.ics`);
      await button(page, 'Continue').tap();
      await expect(page.getByLabel('Name to show on the display')).toHaveValue('City Chess Club');
      await expectUsable(page);
      await button(page, 'Add').tap();
      await expect(page.getByText('City Chess Club added')).toBeVisible();
      await expectUsable(page);
      await follow();
      await expect(today).toContainText('Chess camp');
      await expect(today).toContainText('City Chess Club');

      await page.getByRole('link', { name: 'People', exact: true }).tap();
      await page.getByLabel('Add a person').fill('Reese');
      await button(page, 'Add').tap();
      await expect(page.getByText('Reese added')).toBeVisible();
      await page.getByRole('link', { name: 'Calendars' }).tap();
      await button(page, 'Edit City Chess Club, linked to nobody').tap();
      await expectUsable(page);
      await page.getByLabel('Name', { exact: true }).fill('Chess');
      await button(page, 'Save').tap();
      await expect(page.getByText('City Chess Club is now Chess')).toBeVisible();
      await follow();
      await expect(today).toContainText('Chess');
      await expect(today).not.toContainText('City');

      await button(page, 'Edit Chess, linked to nobody').tap();
      await page.getByLabel('Whose events they are').selectOption('Reese');
      await button(page, 'Save').tap();
      await expect(page.getByText('Chess is now linked to Reese')).toBeVisible();
      await follow();
      await expect(today).toContainText('Reese');

      await button(page, 'Edit Chess, linked to Reese').tap();
      await button(page, 'Replace address').tap();
      await expectUsable(page);
      await page.getByLabel('New address').fill(`${site}/secret-swim.ics`);
      await button(page, 'Save').tap();
      await expect(page.getByText('Chess has a new address')).toBeVisible();
      await follow();
      await expect(today).toContainText('Swim meet');
      await expect(today).not.toContainText('Chess camp');

      await button(page, 'Edit Chess, linked to Reese').tap();
      await expect(page.getByText(longest)).toBeVisible();
      await expectUsable(page);
      expect(await page.content()).not.toContain('secret');
      await page.getByLabel('Name', { exact: true }).fill(longest);
      await button(page, 'Save').tap();
      await expectUsable(page);
      await button(page, `Edit ${longest}, linked to Reese`).tap();
      await button(page, 'Remove calendar').tap();
      await expectUsable(page);
      await button(page, 'Remove').tap();
      await expect(page.getByText(`${longest} removed`)).toBeVisible();
      await expectUsable(page);
      await follow();
      await expect(today).not.toContainText('Swim meet');
      await frame.close();
    });

    test('does the same with only a keyboard', async ({ page, hub, site }) => {
      const press = async (key: string, times = 1) => {
        for (let i = 0; i < times; i++) await page.keyboard.press(key);
      };
      const status = page.getByRole('status');
      const address = page.getByLabel('Add a calendar by its address');
      await page.goto(`${hub}/manage#calendars`);
      await expect(address).toBeVisible();
      // Past the four sections and the link for adding people.
      await press('Tab', 6);
      await expect(address).toBeFocused();
      await page.keyboard.type(`${site}/secret-chess.ics`);
      await press('Enter');
      await expect(page.getByLabel('Name to show on the display')).toBeFocused();
      await press('End');
      await page.keyboard.type(' Team');
      await press('Enter');
      await expect(status).toHaveText('City Chess Club Team added');
      await expect(address).toBeFocused();

      // Past Continue and the two calendars that were there.
      await press('Tab', 4);
      await expect(button(page, 'Edit City Chess Club Team, linked to nobody')).toBeFocused();
      await press('Enter');
      await expect(page.getByLabel('Name', { exact: true })).toBeFocused();
      await page.keyboard.type('!');
      await press('Tab');
      await expect(button(page, 'Replace address')).toBeFocused();
      await expect(button(page, 'Replace address')).toHaveCSS('outline-style', 'solid');
      await press('Enter');
      await expect(page.getByLabel('New address')).toBeFocused();
      await page.keyboard.type(`${site}/secret-swim.ics`);
      await press('Enter');
      await expect(status).toHaveText('Changes to City Chess Club Team! saved');
      await expect(button(page, 'Edit City Chess Club Team!, linked to nobody')).toBeFocused();

      await press('Enter');
      // Past the name, Replace address, Save and Cancel.
      await press('Tab', 4);
      await expect(button(page, 'Remove calendar')).toBeFocused();
      await press('Enter');
      await press('Tab');
      await press('Enter');
      await expect(status).toHaveText('City Chess Club Team! removed');
      await expect(page.getByRole('heading', { name: 'Calendars' })).toBeFocused();
    });
  });
}
