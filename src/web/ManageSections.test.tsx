// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { PersonColor } from '../shared/api.ts';
import { buildApp } from '../server/app.ts';
import { feedOf, stillFeeds, type StillFeeds } from '../server/still-feeds.ts';
import { openStore, type Store } from '../server/store.ts';
import { ManagePage } from './ManagePage.tsx';
import { sampleState } from './test-data.ts';

/** The page talks to the real hub here, only not over the network. */
let store: Store;
let feeds: StillFeeds;
let online: boolean;
const requests: string[] = [];

const connect = () => {
  const app = buildApp({
    settings: sampleState().settings,
    weather: { latest: null },
    feeds,
    store,
    manageUrl: '',
  });
  vi.stubGlobal('fetch', async (path: string, { method, body }: RequestInit) => {
    if (!online) throw new TypeError('Failed to fetch');
    if (method !== 'GET') requests.push(`${method} ${path}`);
    const { statusCode, body: answer } = await app.inject({
      method: method as 'GET',
      url: path,
      headers: { host: '192.168.1.20:8080', origin: 'http://192.168.1.20:8080', ...(body && { 'content-type': 'application/json' }) },
      ...(body && { payload: body as string }),
    });
    return new Response(answer, { status: statusCode });
  });
};

const FAMILY = 'https://calendar.example/secret-family.ics';
const SOCCER = 'https://team.example/soccer.ics';

const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
const show = async (section: string) => {
  window.location.hash = section;
  render(<ManagePage />);
  await settle();
};
const press = async (name: string) => {
  fireEvent.click(screen.getByRole('button', { name }));
  await settle();
};
const field = (label = 'Add a person') => screen.getByLabelText<HTMLInputElement>(label);
const type = (value: string, label?: string) => fireEvent.change(field(label), { target: { value } });
const pick = (name: string) => fireEvent.click(screen.getByRole('radio', { name }));
const submit = async (label?: string) => {
  fireEvent.submit(field(label).form!);
  await settle();
};
const colors = () => screen.queryAllByRole<HTMLInputElement>('radio').map(({ value }) => value);
const chosen = () => screen.queryAllByRole<HTMLInputElement>('radio').find((radio) => radio.checked)?.value;
const listed = () => screen.getAllByRole('button', { name: /^Edit / }).map((row) => row.textContent);
const alert = () => screen.getByRole('alert').textContent;
const said = () => screen.getAllByRole('status').map((status) => status.textContent).join('');
const heading = () => screen.getByRole('heading', { level: 1 }).textContent;
const add = (name: string, color: PersonColor) => store.addPerson({ name, color });
const addCalendar = (name: string, url: string, personId: number | null = null) => {
  const id = store.addCalendar({ name, url, personId });
  feeds.start(id, url);
  return id;
};
const NEW = 'Add a calendar by its address';
const NEW_NAME = 'Name to show on the display';
const whose = () => screen.getByLabelText<HTMLSelectElement>('Whose events they are');
const link = (person: string) => {
  const option = [...whose().options].find(({ text }) => text === person)!;
  fireEvent.change(whose(), { target: { value: option.value } });
};
const saved = () => store.calendars().map(({ name, url, personId }) => [name, url, personId]);
const focused = () => document.activeElement;

beforeEach(() => {
  store = openStore(':memory:');
  online = true;
  requests.length = 0;
  feeds = stillFeeds({
    [FAMILY]: feedOf({ name: 'Anderson Family' }),
    [SOCCER]: feedOf(),
  });
  connect();
});
afterEach(() => {
  cleanup();
  store.close();
  vi.unstubAllGlobals();
  window.location.hash = '';
});

test('moves between sections, and back', async () => {
  await show('');
  const current = () => document.querySelector('[aria-current="page"]')!.textContent;
  expect([heading(), current()]).toEqual(['Meals', 'Meals']);
  for (const name of ['Tasks', 'People', 'Calendars']) {
    await act(async () => { window.location.hash = screen.getByRole<HTMLAnchorElement>('link', { name }).hash; });
    await settle();
    expect([heading(), current()]).toEqual([name, name]);
  }
  await act(async () => { window.history.back(); });
  await settle();
  expect(heading()).toBe('People');
});

test.each([['tasks', 'Tasks'], ['people', 'People'], ['calendars', 'Calendars'], ['meals', 'Meals'], ['chairs', 'Meals']])(
  'opens #%s at %s',
  async (section, name) => {
    await show(section);
    expect(heading()).toBe(name);
  },
);

test('says in any section that the hub cannot be reached, and tries again', async () => {
  online = false;
  await show('people');
  expect(heading()).toBe('People');
  expect(alert()).toContain('The hub can’t be reached.');
  online = true;
  await press('Try again');
  expect(screen.getByText('No people yet')).toBeTruthy();
});

test('adds several people in a row, each with a free color', async () => {
  await show('people');
  expect(colors()).toEqual(['coral', 'lime', 'green', 'teal', 'violet', 'pink']);
  expect(chosen()).toBe('coral');
  type('Nathan');
  pick('Teal');
  await submit();
  expect(said()).toBe('Nathan added');
  expect(document.activeElement).toBe(field());
  expect(field().value).toBe('');
  expect(colors()).not.toContain('teal');
  expect(chosen()).toBe('coral');
  type(' Reese ');
  await submit();
  expect(listed()).toEqual(['Nathan', 'Reese']);
  expect(store.people()).toEqual([
    { id: 1, name: 'Nathan', color: 'teal' },
    { id: 2, name: 'Reese', color: 'coral' },
  ]);
  expect(screen.queryByText('No people yet')).toBeNull();
});

test('says that the list is full after the sixth, until someone is removed', async () => {
  for (const [i, color] of (['coral', 'lime', 'green', 'teal', 'violet'] as const).entries()) {
    add(`P${i}`, color);
  }
  await show('people');
  type('Noa');
  await submit();
  expect(screen.getByText('The list is full')).toBeTruthy();
  expect(said()).toBe('Noa added');
  expect(document.activeElement!.textContent).toBe('People');
  expect(screen.queryByLabelText('Add a person')).toBeNull();
  await press('Edit P0');
  expect(colors()).toEqual(['coral']);
  await press('Remove from the family');
  await press('Remove');
  expect(field()).toBeTruthy();
  expect(colors()).toEqual(['coral']);
});

test.each([
  ['', 'Enter a name for the person.'],
  ['reese', 'Reese is already in the list.'],
  ['x'.repeat(31), 'Shorten the name to 30 characters. It has 31.'],
])('says what to correct in %j, and keeps it', async (name, message) => {
  add('Reese', 'lime');
  await show('people');
  type(name);
  pick('Pink');
  await submit();
  expect(alert()).toBe(message);
  expect(field().value).toBe(name);
  expect(chosen()).toBe('pink');
  expect(field().getAttribute('aria-invalid')).toBe('true');
  expect(document.getElementById(field().getAttribute('aria-describedby')!)!.textContent).toBe(message);
  expect(requests).toEqual([]);
  type('Noa');
  expect(screen.queryByRole('alert')).toBeNull();
});

test('says whose a color is when another phone was first, and offers the rest', async () => {
  await show('people');
  add('Grandma', 'coral');
  type('Noa');
  await submit();
  expect(alert()).toBe('Coral is Grandma’s now. Choose another color.');
  expect(field().value).toBe('Noa');
  expect(listed()).toEqual(['Grandma']);
  expect(colors()).not.toContain('coral');
  // Not swapped for another color without asking.
  expect(chosen()).toBeUndefined();
  await submit();
  expect(alert()).toBe('Choose a color.');
  pick('Violet');
  expect(screen.queryByRole('alert')).toBeNull();
  await submit();
  expect(listed()).toEqual(['Grandma', 'Noa']);
});

test('keeps what was entered when the hub cannot be reached', async () => {
  await show('people');
  online = false;
  type('Noa');
  pick('Violet');
  await submit();
  expect(alert()).toContain('Not saved, because the hub can’t be reached.');
  expect([field().value, chosen()]).toEqual(['Noa', 'violet']);
  online = true;
  await submit();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(store.people()).toEqual([{ id: 1, name: 'Noa', color: 'violet' }]);
});

test('renames and recolors a person, and goes back to the row', async () => {
  add('Reese', 'lime');
  add('Colby', 'green');
  await show('people');
  await press('Edit Reese');
  expect(document.activeElement).toBe(field('Name'));
  // The one Reese has, and those that nobody has.
  const offered = [...document.querySelectorAll<HTMLInputElement>('form[aria-label="Edit Reese"] input[type="radio"]')];
  expect(offered.map(({ value }) => value)).toEqual(['coral', 'lime', 'teal', 'violet', 'pink']);
  expect(offered.find(({ checked }) => checked)!.value).toBe('lime');
  type('colby', 'Name');
  await submit('Name');
  expect(alert()).toBe('Colby is already in the list.');
  type('Therese', 'Name');
  await submit('Name');
  expect(said()).toBe('Reese is now Therese');
  expect(document.activeElement!.textContent).toBe('Therese');

  await press('Edit Therese');
  fireEvent.click(document.querySelector('form[aria-label="Edit Therese"] input[value="pink"]')!);
  await submit('Name');
  expect(said()).toBe('Therese’s color is now pink');
  expect(store.people()[0]).toEqual({ id: 1, name: 'Therese', color: 'pink' });

  requests.length = 0;
  await press('Edit Therese');
  await submit('Name');
  expect(requests).toEqual([]);
  expect(listed()).toEqual(['Therese', 'Colby']);
});

test('keeps a correction that could not be saved', async () => {
  add('Reese', 'lime');
  await show('people');
  await press('Edit Reese');
  online = false;
  type('Therese', 'Name');
  await submit('Name');
  expect(alert()).toContain('Not saved');
  expect(field('Name').value).toBe('Therese');
});

test('names the linked calendars before removing a person', async () => {
  add('Reese', 'lime');
  add('Colby', 'green');
  addCalendar('Soccer', SOCCER, 1);
  await show('people');
  const ask = async (name: string) => {
    await press(`Edit ${name}`);
    await press('Remove from the family');
    expect(document.activeElement!.textContent).toBe(`Remove ${name} from the family?`);
  };
  await ask('Colby');
  expect(screen.getByText('Colby’s events stay on the display.')).toBeTruthy();
  await press('Keep');
  await ask('Reese');
  expect(
    screen.getByText('Soccer will no longer be linked to Reese. Its events stay on the display.'),
  ).toBeTruthy();
  await press('Keep');
  addCalendar('Family', FAMILY, 1);
  document.dispatchEvent(new Event('visibilitychange'));
  await settle();
  await ask('Reese');
  expect(screen.getByText(/^Soccer and Family will no longer .* Their events stay/)).toBeTruthy();
  expect(requests).toEqual([]);
  await press('Remove');
  expect(said()).toBe('Reese removed');
  expect(listed()).toEqual(['Colby']);
  expect(document.activeElement!.textContent).toBe('People');
});

test('adds a calendar in two steps, with the name it gives itself', async () => {
  add('Reese', 'lime');
  await show('calendars');
  expect(screen.getByText('No calendars set up')).toBeTruthy();
  expect(focused()).toBe(document.body);
  type(FAMILY, NEW);
  await submit(NEW);
  expect(store.calendars()).toEqual([]);
  expect(field(NEW_NAME).value).toBe('Anderson Family');
  expect(focused()).toBe(field(NEW_NAME));
  expect(screen.getByText('calendar.example')).toBeTruthy();
  type('Family', NEW_NAME);
  link('Reese');
  await submit(NEW_NAME);
  expect(said()).toBe('Family added');
  expect(saved()).toEqual([['Family', FAMILY, 1]]);
  expect(listed()).toEqual(['FamilyReese']);
  expect(screen.queryByText('No calendars set up')).toBeNull();
  // Ready for the next one, with nothing left of the last.
  expect(focused()).toBe(field(NEW));
  expect(field(NEW).value).toBe('');
  type(SOCCER, NEW);
  await submit(NEW);
  expect([field(NEW_NAME).value, whose().selectedOptions[0]!.text]).toEqual(['', 'Nobody']);
  expect(requests).toEqual([
    'POST /api/calendar-checks',
    'POST /api/calendars',
    'POST /api/calendar-checks',
  ]);
});

test('keeps what was typed when going back to the address', async () => {
  feeds.answers.set('https://other.example/', feedOf({ name: 'Other' }));
  await show('calendars');
  type(FAMILY, NEW);
  await submit(NEW);
  await press('Back');
  expect(field(NEW).value).toBe(FAMILY);
  expect(focused()).toBe(field(NEW));
  // A name that was only suggested makes way for the next one.
  type('https://other.example/', NEW);
  await submit(NEW);
  expect(field(NEW_NAME).value).toBe('Other');
  type('Ours', NEW_NAME);
  await press('Back');
  type(FAMILY, NEW);
  await submit(NEW);
  expect(field(NEW_NAME).value).toBe('Ours');
  // There is nobody to choose yet.
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(screen.getByRole<HTMLAnchorElement>('link', { name: 'Add people' }).hash).toBe('#people');
  await submit(NEW_NAME);
  expect(saved()).toEqual([['Ours', FAMILY, null]]);
});

test.each([
  ['', 'Enter the calendar’s address.'],
  ['soccer', 'That isn’t a web address. It should start with https:// or webcal://.'],
  ['https://nowhere.example/', 'The calendar’s site didn’t answer. Check the address, or try again later.'],
])('says what is wrong with the address %j, and keeps it', async (address, message) => {
  await show('calendars');
  type(address, NEW);
  await submit(NEW);
  expect(alert()).toBe(message);
  expect(field(NEW).value).toBe(address);
  expect(field(NEW).getAttribute('aria-invalid')).toBe('true');
  expect(document.getElementById(field(NEW).getAttribute('aria-describedby')!)!.textContent).toBe(message);
  type(FAMILY, NEW);
  expect(screen.queryByRole('alert')).toBeNull();
});

test('keeps a new calendar’s entries when it cannot be saved', async () => {
  add('Reese', 'lime');
  await show('calendars');
  type(FAMILY, NEW);
  await submit(NEW);
  type('Family', NEW_NAME);
  link('Reese');
  // Another phone is first with the name.
  addCalendar('family', SOCCER);
  await submit(NEW_NAME);
  expect(alert()).toBe('family is already in the list.');
  expect([field(NEW_NAME).value, whose().selectedOptions[0]!.text]).toEqual(['Family', 'Reese']);
  expect(listed()).toEqual(['familyNobody']);
  type('Ours', NEW_NAME);
  online = false;
  await submit(NEW_NAME);
  expect(alert()).toContain('Not saved, because the hub can’t be reached.');
  online = true;
  store.removePerson(1, '2026-12-29');
  await submit(NEW_NAME);
  expect(alert()).toBe('That person is no longer in the list.');
  expect(field(NEW_NAME).value).toBe('Ours');
  await submit(NEW_NAME);
  expect(saved().at(-1)).toEqual(['Ours', FAMILY, null]);
});

test('says that it is checking, and does not ask twice', async () => {
  let finish = () => {};
  const { retrieve } = feeds;
  feeds.retrieve = async (url) => {
    await new Promise<void>((resolve) => (finish = resolve));
    return retrieve(url);
  };
  await show('calendars');
  type(FAMILY, NEW);
  await submit(NEW);
  expect(screen.getByRole('button', { name: 'Checking…' })).toBeTruthy();
  await submit(NEW);
  finish();
  await settle();
  expect(requests).toEqual(['POST /api/calendar-checks']);
  expect(field(NEW_NAME)).toBeTruthy();
});

test('gives a calendar’s site longer to answer than the hub', async () => {
  const limits = vi.spyOn(AbortSignal, 'timeout');
  await show('calendars');
  type(FAMILY, NEW);
  await submit(NEW);
  expect(limits.mock.calls).toEqual([[10_000], [30_000]]);
  limits.mockRestore();
});

test('renames a calendar and links it, each alone', async () => {
  add('Nathan', 'teal');
  add('Reese', 'lime');
  addCalendar('Family', FAMILY);
  addCalendar('Soccer', SOCCER, 2);
  await show('calendars');
  expect(listed()).toEqual(['FamilyNobody', 'SoccerReese']);
  await press('Edit Family, linked to nobody');
  expect(focused()).toBe(field('Name'));
  expect(screen.getByText('Anderson Family')).toBeTruthy();
  expect(screen.getByText('calendar.example')).toBeTruthy();
  expect(document.body.innerHTML).not.toContain('secret');
  type('soccer', 'Name');
  await submit('Name');
  expect(alert()).toBe('Soccer is already in the list.');
  type('Home', 'Name');
  await submit('Name');
  expect(said()).toBe('Family is now Home');
  expect(focused()!.textContent).toBe('HomeNobody');

  await press('Edit Home, linked to nobody');
  link('Nathan');
  await submit('Name');
  expect(said()).toBe('Home is now linked to Nathan');
  await press('Edit Soccer, linked to Reese');
  // This one gives itself no name.
  expect(screen.getByText('team.example').parentElement!.children).toHaveLength(1);
  link('Nobody');
  await submit('Name');
  expect(said()).toBe('Soccer is now linked to nobody');
  expect(saved()).toEqual([['Home', FAMILY, 1], ['Soccer', SOCCER, null]]);
  expect(feeds.retrieved).toEqual([]);

  requests.length = 0;
  await press('Edit Home, linked to Nathan');
  await submit('Name');
  expect(requests).toEqual([]);
});

test('replaces an address, or keeps the saved one', async () => {
  addCalendar('Family', FAMILY);
  await show('calendars');
  await press('Edit Family, linked to nobody');
  await press('Replace address');
  expect(focused()).toBe(field('New address'));
  expect(field('New address').value).toBe('');
  await submit('Name');
  expect(alert()).toBe('Enter the calendar’s address.');
  type('https://nowhere.example/', 'New address');
  await submit('Name');
  expect(alert()).toContain('didn’t answer');
  expect(field('New address').value).toBe('https://nowhere.example/');
  expect(field('New address').getAttribute('aria-invalid')).toBe('true');
  expect(field('Name').getAttribute('aria-invalid')).toBeNull();
  expect(saved()).toEqual([['Family', FAMILY, null]]);
  await press('Keep the saved address');
  expect(focused()!.textContent).toBe('Replace address');
  expect(screen.queryByRole('alert')).toBeNull();

  await press('Replace address');
  type(SOCCER, 'New address');
  await submit('Name');
  expect(said()).toBe('Family has a new address');
  expect(saved()).toEqual([['Family', SOCCER, null]]);
  expect(document.body.innerHTML).not.toContain(SOCCER);

  await press('Edit Family, linked to nobody');
  await press('Replace address');
  type('Ours', 'Name');
  type(FAMILY, 'New address');
  await submit('Name');
  expect(said()).toBe('Changes to Ours saved');
  expect(saved()).toEqual([['Ours', FAMILY, null]]);
});

test('removes a calendar only after confirming it', async () => {
  addCalendar('Family', FAMILY);
  await show('calendars');
  await press('Edit Family, linked to nobody');
  await press('Remove calendar');
  expect(focused()!.textContent).toBe('Remove Family from the hub?');
  await press('Keep');
  expect(requests).toEqual([]);
  expect(focused()!.textContent).toBe('FamilyNobody');
  await press('Edit Family, linked to nobody');
  await press('Remove calendar');
  online = false;
  await press('Remove');
  expect(alert()).toContain('Not saved');
  online = true;
  await press('Remove');
  expect(said()).toBe('Family removed');
  expect(focused()!.textContent).toBe('Calendars');
  expect(store.calendars()).toEqual([]);
  expect(screen.getByText('No calendars set up')).toBeTruthy();
});

test('says so when another phone has removed the calendar', async () => {
  const id = addCalendar('Family', FAMILY);
  addCalendar('Soccer', SOCCER);
  await show('calendars');
  await press('Edit Family, linked to nobody');
  store.removeCalendar(id);
  type('Home', 'Name');
  await submit('Name');
  expect(said()).toBe('Family is no longer in the list');
  expect(listed()).toEqual(['SoccerNobody']);
  expect(focused()!.textContent).toBe('Calendars');
});
