// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { PersonColor } from '../shared/api.ts';
import { buildApp } from '../server/app.ts';
import { openStore, type Store } from '../server/store.ts';
import { ManagePage } from './ManagePage.tsx';
import { sampleState } from './test-data.ts';

/** The page talks to the real hub here, only not over the network. */
let store: Store;
let online: boolean;
const requests: string[] = [];

const connect = (names: string[]) => {
  const app = buildApp({
    settings: sampleState().settings,
    weather: { latest: null },
    calendars: names.map((name) => ({ name, feed: { latest: null, lastSuccess: null } })),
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
const calendar = (name: string) => screen.getByLabelText<HTMLSelectElement>(name);
const shown = (name: string) => calendar(name).selectedOptions[0]!.textContent;
const link = async (name: string, person: string) => {
  const option = [...calendar(name).options].find(({ text }) => text === person)!;
  fireEvent.change(calendar(name), { target: { value: option.value } });
  await settle();
};

beforeEach(() => {
  store = openStore(':memory:');
  online = true;
  requests.length = 0;
  connect(['Family', 'Work / travel', 'Soccer']);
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
  for (const name of ['Chores', 'People', 'Calendars']) {
    await act(async () => { window.location.hash = screen.getByRole<HTMLAnchorElement>('link', { name }).hash; });
    await settle();
    expect([heading(), current()]).toEqual([name, name]);
  }
  await act(async () => { window.history.back(); });
  await settle();
  expect(heading()).toBe('People');
});

test.each([['chores', 'Chores'], ['people', 'People'], ['calendars', 'Calendars'], ['meals', 'Meals'], ['chairs', 'Meals']])(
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
  store.linkCalendar('Soccer', 1);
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
  store.linkCalendar('Family', 1);
  document.dispatchEvent(new Event('visibilitychange'));
  await settle();
  await ask('Reese');
  expect(screen.getByText(/^Family and Soccer will no longer .* Their events stay/)).toBeTruthy();
  expect(requests).toEqual([]);
  await press('Remove');
  expect(said()).toBe('Reese removed');
  expect(listed()).toEqual(['Colby']);
  expect(document.activeElement!.textContent).toBe('People');
});

test('links calendars to people and to nobody', async () => {
  add('Nathan', 'teal');
  add('Reese', 'lime');
  store.linkCalendar('Soccer', 2);
  await show('calendars');
  expect(['Family', 'Work / travel', 'Soccer'].map(shown)).toEqual(['Nobody', 'Nobody', 'Reese']);
  expect([...calendar('Family').options].map(({ text }) => text)).toEqual(['Nobody', 'Nathan', 'Reese']);
  await link('Work / travel', 'Nathan');
  expect(shown('Work / travel')).toBe('Nathan');
  expect(said()).toBe('Work / travel is now linked to Nathan');
  await link('Soccer', 'Nobody');
  expect(shown('Soccer')).toBe('Nobody');
  expect(said()).toBe('Soccer is now linked to nobody');
  expect(requests).toEqual([
    'PUT /api/calendar-links/Work%20%2F%20travel',
    'DELETE /api/calendar-links/Soccer',
  ]);
});

test('keeps the last of several quick choices', async () => {
  add('Nathan', 'teal');
  add('Reese', 'lime');
  await show('calendars');
  fireEvent.change(calendar('Family'), { target: { value: '1' } });
  fireEvent.change(calendar('Soccer'), { target: { value: '1' } });
  fireEvent.change(calendar('Family'), { target: { value: '2' } });
  expect(shown('Family')).toBe('Reese');
  await settle();
  expect([shown('Family'), shown('Soccer')]).toEqual(['Reese', 'Nathan']);
  const personOf = store.calendarLinks();
  expect([personOf('Family'), personOf('Soccer')]).toEqual([2, 1]);
});

test('goes back to the saved link when a new one could not be saved', async () => {
  add('Nathan', 'teal');
  add('Reese', 'lime');
  store.linkCalendar('Family', 1);
  await show('calendars');
  online = false;
  await link('Family', 'Reese');
  expect(alert()).toContain('Not saved');
  expect(shown('Family')).toBe('Nathan');
  online = true;
  store.removePerson(2, '2026-12-28');
  await link('Family', 'Reese');
  expect(alert()).toBe('That person is no longer in the list.');
  expect(shown('Family')).toBe('Nathan');
  expect([...calendar('Family').options].map(({ text }) => text)).toEqual(['Nobody', 'Nathan']);
});

test('asks for people first, and says when there are no calendars', async () => {
  await show('calendars');
  expect(screen.getByText('No people to link to yet')).toBeTruthy();
  expect(screen.getByText('Work / travel')).toBeTruthy();
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(screen.getByRole<HTMLAnchorElement>('link', { name: 'Add people' }).hash).toBe('#people');
  cleanup();
  connect([]);
  await show('calendars');
  expect(screen.getByText('No calendars set up')).toBeTruthy();
  expect(screen.queryByText('No people to link to yet')).toBeNull();
});
