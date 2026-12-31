import type { Page } from '@playwright/test';
import type { CalendarEvent, HubState, Person } from '../../src/shared/api.ts';
import { daysFrom } from '../../src/shared/days.ts';
import {
  busyEvents,
  minutes,
  sampleEvents,
  samplePeople,
  withPeople,
} from '../../src/web/test-data.ts';
import {
  enlargeText,
  expectToFit,
  expectWholeWeek,
  long,
  measure,
  open,
  openWeek,
  pass,
  rowsIn,
  widest,
  WIDEST_NOW,
} from './frame.ts';
import { change, expect, expectUsable, state, test } from './own-hub.ts';

const six: Person[] = [...samplePeople(), { id: 6, name: 'Grandma', color: 'pink' }];
const longNames = six.map((person, i) => ({ ...person, name: `Great-Grandmother Wilhelmina ${i}` }));
/** One person's, several people's, everyone's and nobody's, in turn. */
const whose = [[3], [3, 4], [1, 2, 3, 4, 5, 6], [], [1, 2, 3, 4, 5]];
const shared = (events: CalendarEvent[]) =>
  events.map((event, i) => ({ ...event, people: whose[i % whose.length]! }));
const fullest: Partial<HubState> = {
  ...widest,
  people: longNames,
  events: shared(widest.events),
  dinners: daysFrom('2026-09-30').map((date) => ({ date, meal: { id: 1, name: long } })),
};
const events = withPeople(sampleEvents(), {
  Christmas: [1, 2, 3, 4, 5],
  Dinner: [3, 4],
  'Flight to Denver': [2],
  'Winter tournament': [3],
});

const legend = (page: Page) => page.getByRole('group', { name: 'Show one person’s events' });
const choose = (page: Page, name: string) =>
  legend(page).getByRole('button', { name, exact: true }).tap();

/** Large enough to touch, beside one another, and clear of the (i) button. */
async function expectLegend(page: Page, count: number) {
  const buttons = await legend(page).getByRole('button').all();
  expect(buttons).toHaveLength(count);
  let end = 0;
  for (const button of [...buttons, page.getByRole('button', { name: 'About Family Hub' })]) {
    const box = (await button.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(end);
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(72);
    end = box.x + box.width;
  }
}
const cutNames = (page: Page) =>
  legend(page).getByRole('button').evaluateAll((buttons) =>
    buttons
      .map((button) => button.children[1]!)
      .filter((name) => name.scrollWidth > name.clientWidth)
      .map((name) => name.textContent),
  );

for (const height of [1920, 1800]) {
  for (const scale of [1, 1.3]) {
    test.describe(`at 1080 x ${height} with text at ${scale * 100}%`, () => {
      test.use({ viewport: { width: 1080, height } });

      test('fits people on Home, with the longest names', async ({ page }) => {
        await open(page, fullest, WIDEST_NOW);
        await enlargeText(page, scale);
        await expectToFit(page);
      });

      test('fits the fullest week with a legend, for everyone and for one person', async ({ page }) => {
        await open(page, fullest, WIDEST_NOW);
        await openWeek(page);
        await enlargeText(page, scale);
        await expectLegend(page, 6);
        await expectToFit(page);
        await expectWholeWeek(page);
        await choose(page, longNames[2]!.name);
        await expectLegend(page, 6);
        await expectToFit(page);
        await expectWholeWeek(page);
      });

      test('fits the fullest week with a legend and a notice', async ({ page }) => {
        await open(page, fullest, WIDEST_NOW);
        await page.route('/api/state', (route) => route.abort());
        await pass(page, minutes(6));
        await openWeek(page);
        await enlargeText(page, scale);
        const notice = page.getByText('Not updating since');
        await expect(notice).toBeVisible();
        await expectLegend(page, 6);
        await expectToFit(page);
        await expectWholeWeek(page);
        const last = (await page.getByRole('region').last().boundingBox())!;
        expect(last.y + last.height).toBeLessThanOrEqual((await notice.boundingBox())!.y + 1);
        await choose(page, longNames[2]!.name);
        await expectToFit(page);
        await expectWholeWeek(page);
      });

      test('fits a week with nothing for someone but dinners', async ({ page }) => {
        await open(page, { ...fullest, people: six }, WIDEST_NOW);
        await openWeek(page);
        await enlargeText(page, scale);
        await choose(page, 'Grandma');
        await expectToFit(page);
        await expectWholeWeek(page);
      });

      test('gives six ordinary names in full, whoever is chosen', async ({ page }) => {
        await open(page, { people: six, events });
        await openWeek(page);
        await enlargeText(page, scale);
        await expectLegend(page, 6);
        expect(await cutNames(page)).toEqual([]);
        for (const { name } of six) {
          await choose(page, name);
          await expectLegend(page, 6);
          expect(await cutNames(page), name).toEqual([]);
          await expectToFit(page);
        }
      });

      test('cuts the longest names first', async ({ page }) => {
        const people = six.map((person, i) => (i > 3 ? { ...person, name: longNames[i]!.name } : person));
        await open(page, { people, events });
        await openWeek(page);
        await enlargeText(page, scale);
        await expectLegend(page, 6);
        expect(await cutNames(page)).toEqual(people.slice(4).map(({ name }) => name));
        await expectToFit(page);
      });

      test('gives details back when only one person’s events are shown', async ({ page }) => {
        const visits = scale === 1 ? 9 : 5;
        const busy = busyEvents(visits).map((event) => ({
          ...event,
          people: event.title === 'Dinner' ? [3] : [1],
        }));
        await open(page, { people: samplePeople(), events: busy });
        await openWeek(page);
        await enlargeText(page, scale);
        await expect(page.getByText('to 6:00 PM')).toHaveCount(0);
        await choose(page, 'Reese');
        await expect(page.getByText('to 6:00 PM')).toBeVisible();
        await expect(page.getByText('Grandma’s house')).toBeVisible();
        await expect(page.getByText('Nothing for Reese')).toHaveCount(6);
        await expectToFit(page);
        await expectWholeWeek(page);
      });

      test('keeps the bar beside a long title on one line', async ({ page }) => {
        const visits = scale === 1 ? 9 : 5;
        const busy = busyEvents(visits).map((event) => ({
          ...event,
          title: event.title === 'Visit 1' ? long : event.title,
          people: event.title === 'Visit 1' ? [3, 4] : [],
        }));
        await open(page, { people: samplePeople(), events: busy });
        await openWeek(page);
        await enlargeText(page, scale);
        const row = rowsIn(page, /Today/).filter({ hasText: long });
        const bar = (await row.getByRole('img', { name: 'Reese, Colby' }).boundingBox())!;
        expect(bar.width).toBeGreaterThanOrEqual(10);
        expect(bar.height).toBeGreaterThanOrEqual((await row.boundingBox())!.height * 0.8);
      });

      test('fits an opened day with a legend', async ({ page }) => {
        await open(page, { people: six, events });
        await openWeek(page);
        await enlargeText(page, scale);
        await page.getByRole('button', { name: 'Open Today' }).tap();
        await expectLegend(page, 6);
        await expectToFit(page);
        await choose(page, 'Reese');
        // Dinner is shared, and Christmas is for five of the six.
        await expect(page.getByRole('listitem')).toHaveCount(2);
        await expectToFit(page);
        for (const { name, size } of await measure(page)) expect(size, name).toBeGreaterThanOrEqual(24);
      });
    });
  }
}

test('is legible up close with the longest names', async ({ page }) => {
  await open(page, fullest, WIDEST_NOW);
  await openWeek(page);
  for (const { name, size } of await measure(page)) expect(size, name).toBeGreaterThanOrEqual(24);
});

for (const width of [360, 430]) {
  test.describe(`on a phone ${width} px wide`, () => {
    test.use({ viewport: { width, height: 740 }, isMobile: true, deviceScaleFactor: 3 });
    const add = (page: Page) => page.getByRole('button', { name: 'Add', exact: true });

    test('adds and links people by touch, and shows them on the display', async ({ page, hub, browser }) => {
      await page.goto(`${hub}/manage`);
      await page.getByRole('link', { name: 'People' }).tap();
      await expect(page.getByText('No people yet')).toBeVisible();
      await expectUsable(page);
      const longest = 'W'.repeat(30);
      for (const [name, color] of [['Reese', 'Lime'], ['Colby', 'Green'], [longest, 'Pink']] as const) {
        await page.getByLabel('Add a person').fill(name);
        await page.getByRole('radio', { name: color }).tap();
        await add(page).tap();
        await expect(page.getByText(`${name} added`)).toBeVisible();
        await expectUsable(page);
      }
      await page.getByLabel('Add a person').fill('reese');
      await add(page).tap();
      await expect(page.getByText('Reese is already in the list.')).toBeVisible();
      await expectUsable(page);

      await page.getByRole('link', { name: 'Calendars' }).tap();
      const link = async (calendar: string, before: string, person: string) => {
        await page.getByRole('button', { name: `Edit ${calendar}, linked to ${before}` }).tap();
        await page.getByLabel('Whose events they are').selectOption(person);
        await expectUsable(page);
        await page.getByRole('button', { name: 'Save' }).tap();
        const now = person === 'Nobody' ? 'nobody' : person;
        await expect(page.getByText(`${calendar} is now linked to ${now}`)).toBeVisible();
      };
      await link('Soccer', 'nobody', 'Reese');
      await link('Family', 'nobody', longest);
      await expectUsable(page);
      await link('Family', longest, 'Nobody');

      await page.goBack();
      await page.getByRole('button', { name: `Edit ${longest}` }).tap();
      await expectUsable(page);
      await page.getByRole('button', { name: 'Remove from the family' }).tap();
      await expectUsable(page);
      await page.getByRole('button', { name: 'Remove', exact: true }).tap();
      await expect(page.getByRole('listitem')).toHaveText(['Reese', 'Colby']);

      const whose = (await state(hub)).events.filter(({ people }) => people.length > 0);
      expect(whose.map(({ title }) => title)).toEqual(['Winter tournament', 'Practice']);
      const frame = await browser.newPage({ viewport: { width: 1080, height: 1920 }, hasTouch: true });
      await frame.clock.setFixedTime('2026-12-25T15:42:00Z');
      await frame.goto(hub);
      await openWeek(frame);
      await expect(legend(frame).getByRole('button')).toHaveText(['Reese', 'Colby']);
      const practice = rowsIn(frame, /Monday/);
      await expect(practice.getByRole('img', { name: 'Reese' })).toBeVisible();
      await choose(frame, 'Colby');
      await expect(frame.getByRole('listitem')).toHaveCount(0);
      await frame.close();
    });

    test('does the same with only a keyboard', async ({ page, hub }) => {
      await change(hub, 'POST', '/api/people', { name: 'Reese', color: 'lime' });
      await page.goto(`${hub}/manage`);
      const press = async (key: string, times = 1) => {
        for (let i = 0; i < times; i++) await page.keyboard.press(key);
      };
      await expect(page.getByLabel('Add a meal')).toBeVisible();
      await press('Tab', 3);
      const people = page.getByRole('link', { name: 'People' });
      await expect(people).toBeFocused();
      await expect(people).toHaveCSS('outline-style', 'solid');
      await press('Enter');
      await expect(page.getByRole('heading', { name: 'People' })).toBeVisible();
      await press('Tab', 2);
      await expect(page.getByLabel('Add a person')).toBeFocused();
      await page.keyboard.type('Colby');
      await press('Tab');
      await expect(page.getByRole('radio', { name: 'Coral' })).toBeFocused();
      await press('ArrowDown');
      const green = page.getByRole('radio', { name: 'Green' });
      await expect(green).toBeChecked();
      await expect(page.locator('label', { has: green })).toHaveCSS('outline-style', 'solid');
      await press('Enter');
      await expect(page.getByText('Colby added')).toBeVisible();
      await expect(page.getByLabel('Add a person')).toBeFocused();

      // Past the colors and the Add button.
      await press('Tab', 3);
      await expect(page.getByRole('button', { name: 'Edit Reese' })).toBeFocused();
      await press('Enter');
      await expect(page.getByLabel('Name')).toBeFocused();
      await press('End');
      await page.keyboard.type(' Ann');
      await press('Enter');
      await expect(page.getByRole('button', { name: 'Edit Reese Ann' })).toBeFocused();

      await page.getByRole('link', { name: 'Calendars' }).focus();
      await press('Enter');
      await expect(page.getByRole('heading', { name: 'Calendars' })).toBeVisible();
      // Past the address and Continue.
      await press('Tab', 3);
      await expect(page.getByRole('button', { name: 'Edit Family' })).toBeFocused();
      await press('Enter');
      await expect(page.getByLabel('Name')).toBeFocused();
      await press('Tab');
      await expect(page.getByLabel('Whose events they are')).toBeFocused();
      await page.keyboard.type('Reese');
      await press('Tab', 2);
      await press('Enter');
      await expect(page.getByText('Family is now linked to Reese Ann')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Edit Family' })).toBeFocused();
    });
  });
}
