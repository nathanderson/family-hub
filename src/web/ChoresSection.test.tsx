// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Chore } from '../shared/api.ts';
import { buildApp } from '../server/app.ts';
import { openStore, type Store } from '../server/store.ts';
import { ManagePage } from './ManagePage.tsx';
import { samplePeople, sampleState } from './test-data.ts';

/** The page talks to the real hub here, only not over the network. */
let store: Store;
let online: boolean;
const requests: string[] = [];

const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
const show = async (section = 'chores') => {
  window.location.hash = section;
  render(<ManagePage />);
  await settle();
};
const press = async (name: string | RegExp) => {
  fireEvent.click(screen.getByRole('button', { name }));
  await settle();
};
const box = (label: string) => screen.getByLabelText<HTMLInputElement | HTMLSelectElement>(label);
const type = (value: string, label = 'Name') => fireEvent.change(box(label), { target: { value } });
const choose = (label: string, text: string) => {
  const option = [...(box(label) as HTMLSelectElement).options].find((option) => option.text === text)!;
  fireEvent.change(box(label), { target: { value: option.value } });
};
const options = (label: string) =>
  [...(box(label) as HTMLSelectElement).options].map(({ text }) => text);
const isChosen = (name: string) => screen.getByRole<HTMLInputElement>('radio', { name }).checked;
const plan = () => screen.queryByTestId('plan')?.textContent;
const listed = () => screen.getAllByRole('button', { name: /^Edit / }).map((row) => row.textContent);
const alert = () => screen.getByRole('alert').textContent;
const said = () => screen.getAllByRole('status').map((status) => status.textContent).join('');
const focused = () => document.activeElement;
const DROP = 'Drop it and start fresh';
const KEEP = 'Keep it as overdue until it’s done';

const daily: Omit<Chore, 'id'> = {
  name: 'Feed the dog',
  personIds: [],
  turns: null,
  turnsFrom: '2026-12-28',
  partOfDay: null,
  schedule: { every: 'day' },
  carryOver: false,
  startsOn: '2026-12-28',
};

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse('2026-12-28T17:00:00Z'), toFake: ['Date'] });
  store = openStore(':memory:');
  for (const { name, color } of samplePeople()) store.addPerson({ name, color });
  online = true;
  requests.length = 0;
  const app = buildApp({
    settings: sampleState().settings,
    weather: { latest: null },
    calendars: [{ name: 'Soccer', feed: { latest: null, lastSuccess: null } }],
    store,
    manageUrl: '',
  });
  vi.stubGlobal('fetch', async (path: string, { method, body }: RequestInit) => {
    if (!online) throw new TypeError('Failed to fetch');
    if (method !== 'GET') requests.push(`${method} ${path}`);
    const host = '192.168.1.20:8080';
    const { statusCode, body: answer } = await app.inject({
      method: method as 'GET',
      url: path,
      headers: { host, origin: `http://${host}`, ...(body && { 'content-type': 'application/json' }) },
      ...(body && { payload: body as string }),
    });
    return new Response(answer, { status: statusCode });
  });
});
afterEach(() => {
  cleanup();
  store.close();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  window.location.hash = '';
});

test('adds a chore for anyone, and one for a person', async () => {
  await show();
  expect(screen.getByText('No chores yet')).toBeTruthy();
  await press('Add a chore');
  expect(focused()).toBe(box('Name'));
  expect(plan()).toBe('Every day, next today');
  type(' Water  the plants ');
  await press('Add');
  expect(said()).toBe('Water the plants added');
  expect(focused()).toBe(screen.getByRole('button', { name: 'Add a chore' }));

  await press('Add a chore');
  type('Feed the dog');
  choose('Who does it', 'Reese');
  choose('Part of the day', 'Morning');
  await press('Add');
  expect(listed()).toEqual([
    'Feed the dogReese · Every day, morning',
    'Water the plantsAnyone · Every day',
  ]);
  expect(store.chores()).toMatchObject([
    { personIds: [3], partOfDay: 'morning', carryOver: false },
    { personIds: [], partOfDay: null, turns: null },
  ]);
});

test('suggests what happens when it is missed, until someone chooses', async () => {
  await show();
  await press('Add a chore');
  expect(isChosen(DROP)).toBe(true);
  for (const every of ['Weekly', 'Monthly', 'Once']) {
    choose('How often', every);
    expect(isChosen(KEEP)).toBe(true);
  }
  fireEvent.click(screen.getByRole('radio', { name: DROP }));
  choose('How often', 'Weekly');
  expect(isChosen(DROP)).toBe(true);
});

test('says every kind of schedule in words, and saves it', async () => {
  await show();
  await press('Add a chore');
  type('Recycling');
  choose('How often', 'Weekly');
  expect(plan()).toBeUndefined();
  await press('Tuesday');
  expect(plan()).toBe('Every week on Tuesday, next on December 29');
  expect(screen.queryByLabelText('First date')).toBeNull();
  choose('Repeat', 'Every 2 weeks');
  expect(box('First date').value).toBe('2026-12-29');
  type('2027-01-05', 'First date');
  expect(plan()).toBe('Every 2 weeks on Tuesday, next on January 5');
  // Another day needs another first date.
  await press('Tuesday');
  await press('Friday');
  expect(box('First date').value).toBe('2027-01-01');
  choose('How often', 'Monthly');
  choose('Day of the month', '31st, or the last day');
  expect(plan()).toBe('Every month on the 31st, or the last day, next on December 31');
  choose('How often', 'Once');
  type('2027-01-08', 'Date');
  expect(plan()).toBe('Once, on Friday, January 8');
  await press('Add');
  expect(store.chores()).toMatchObject([
    { schedule: { every: 'once', date: '2027-01-08' }, startsOn: '2027-01-08', carryOver: true },
  ]);
});

test('sets up turns in the order that people are touched', async () => {
  await show();
  await press('Add a chore');
  type('Feed the dog');
  choose('Who does it', 'Take turns');
  await press('Add');
  expect(alert()).toBe('Choose at least two people to take turns.');
  expect(focused()!.textContent).toBe('Nathan');
  for (const name of ['Nathan', 'Reese', 'Colby', 'Noa']) await press(name);
  // Touching again takes someone out, and the others move up.
  await press(/^Nathan/);
  expect(screen.getAllByRole('button', { pressed: true }).map((b) => b.textContent)).toEqual([
    'Reese1',
    'Colby2',
    'Noa3',
  ]);
  expect(options('Change turns')).toEqual(['Every chore', 'Weekly', 'Two weeks', 'Monthly']);
  expect(plan()).toBe(
    'Every day, next today. Reese this week, then Colby, then Noa. Turns change on Sunday.',
  );
  await press('Add');
  expect(listed()).toEqual(['Feed the dogReese next · Every day']);
  expect(store.chores()).toMatchObject([{ personIds: [3, 4, 5], turns: 'week' }]);
});

test('offers only turns that suit the schedule', async () => {
  await show();
  await press('Add a chore');
  choose('Who does it', 'Take turns');
  choose('Change turns', 'Weekly');
  choose('How often', 'Weekly');
  choose('Repeat', 'Every 2 weeks');
  expect(options('Change turns')).toEqual(['Every chore', 'Two weeks', 'Monthly']);
  expect((box('Change turns') as HTMLSelectElement).value).toBe('chore');
  choose('How often', 'Once');
  expect(options('Who does it')).not.toContain('Take turns');
  expect(screen.queryByLabelText('Change turns')).toBeNull();
});

test('keeps whose turn it is when only the name changes', async () => {
  store.addChore({ ...daily, personIds: [3, 4, 5], turns: 'week', turnsFrom: '2026-12-20' });
  await show();
  expect(listed()).toEqual(['Feed the dogColby next · Every day']);
  await press(/^Edit Feed the dog/);
  expect(plan()).toContain('Colby this week, then Noa, then Reese.');
  type('Feed Rex');
  await press('Save');
  expect(said()).toBe('Feed Rex saved');
  expect(focused()!.textContent).toBe('Feed RexColby next · Every day');
});

test('changes a chore, and cancels without changing it', async () => {
  store.addChore({ ...daily, personIds: [3] });
  await show();
  await press(/^Edit/);
  type('Something else');
  await press('Cancel');
  expect(requests).toEqual([]);
  expect(focused()!.textContent).toBe('Feed the dogReese · Every day');
  await press(/^Edit/);
  expect(box('Name').value).toBe('Feed the dog');
  choose('Who does it', 'Anyone');
  choose('How often', 'Weekly');
  await press('Monday');
  await press('Thursday');
  await press('Save');
  expect(listed()).toEqual(['Feed the dogAnyone · Every week on Mon and Thu']);
});

test('removes a chore after asking', async () => {
  store.addChore(daily);
  await show();
  await press(/^Edit/);
  await press('Remove this chore');
  expect(focused()!.textContent).toBe('Remove Feed the dog?');
  await press('Keep');
  expect(store.chores()).toHaveLength(1);
  await press(/^Edit/);
  await press('Remove this chore');
  await press('Remove');
  expect(said()).toBe('Feed the dog removed');
  expect(store.chores()).toEqual([]);
  expect(focused()).toBe(screen.getByRole('heading', { name: 'Chores' }));
});

test('points to what has to be corrected, and keeps what was entered', async () => {
  await show();
  await press('Add a chore');
  choose('How often', 'Weekly');
  await press('Add');
  expect(alert()).toBe('Enter a name for the chore.');
  expect(focused()).toBe(box('Name'));
  type('Trash');
  expect(screen.queryByRole('alert')).toBeNull();
  await press('Add');
  expect(alert()).toBe('Choose at least one day.');
  expect(focused()!.getAttribute('aria-label')).toBe('Sunday');
  await press('Tuesday');
  choose('Repeat', 'Every 3 weeks');
  type('2026-12-30', 'First date');
  await press('Add');
  expect(alert()).toBe('Choose a first date that is on one of these days.');
  expect(focused()).toBe(box('First date'));
  expect(box('Name').value).toBe('Trash');
  expect(requests).toEqual([]);
});

test('keeps what was entered when the hub cannot be reached', async () => {
  await show();
  await press('Add a chore');
  type('Trash');
  choose('Who does it', 'Noa');
  online = false;
  await press('Add');
  expect(alert()).toContain('the hub can’t be reached');
  expect([box('Name').value, (box('Who does it') as HTMLSelectElement).value]).toEqual(['Trash', '5']);
  online = true;
  await press('Add');
  expect(listed()).toEqual(['TrashNoa · Every day']);
});

test('says when a person has been removed by someone else', async () => {
  await show();
  await press('Add a chore');
  type('Trash');
  choose('Who does it', 'Noa');
  store.removePerson(5, '2026-12-28');
  await press('Add');
  expect(alert()).toBe('Someone you chose is no longer in the list.');
  expect(options('Who does it')).not.toContain('Noa');
});

test('says what happens to the chores of a person who is removed', async () => {
  store.linkCalendar('Soccer', 3);
  await show('people');
  const question = async (name: string) => {
    await press(`Edit ${name}`);
    await press('Remove from the family');
    const text = screen.getByRole('group', { name: /^Remove/ }).querySelectorAll('p')[1]!.textContent;
    await press('Keep');
    return text;
  };
  expect(await question('Nathan')).toBe('Nathan’s events stay on the display.');
  store.addChore({ ...daily, name: 'Homework', personIds: [3] });
  store.addChore({ ...daily, personIds: [3, 4, 5], turns: 'week' });
  store.addChore({ ...daily, name: 'Trash', personIds: [1, 2], turns: 'week' });
  cleanup();
  await show('people');
  expect(await question('Reese')).toBe(
    'Soccer will no longer be linked to Reese. Its events stay on the display. ' +
      'Homework stays too, for anyone to do. Colby and Noa go on taking turns with Feed the dog.',
  );
  expect(await question('Nathan')).toBe(
    'Nathan’s events stay on the display. Trash is then always Lindsey’s.',
  );
  store.addChore({ ...daily, name: 'Beds', personIds: [3] });
  store.addChore({ ...daily, name: 'Dishes', personIds: [3, 4], turns: 'chore' });
  cleanup();
  await show('people');
  expect(await question('Reese')).toContain(
    '2 chores stay too, for anyone to do. 2 chores that Reese takes turns with go on without them.',
  );
});
