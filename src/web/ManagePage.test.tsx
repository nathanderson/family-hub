// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Meal } from '../shared/api.ts';
import { byName } from '../shared/meals.ts';
import { ManagePage } from './ManagePage.tsx';

let meals: Meal[];
let online: boolean;
let refusal: { status: number; body: object } | null;
const requests: string[] = [];

const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve)); });
const show = async () => {
  render(<ManagePage />);
  await settle();
};
const press = async (name: string) => {
  fireEvent.click(screen.getByRole('button', { name }));
  await settle();
};
const field = (label = 'Add a meal') => screen.getByLabelText<HTMLInputElement>(label);
const type = (value: string, label?: string) =>
  fireEvent.change(field(label), { target: { value } });
const submit = async (label?: string) => {
  fireEvent.submit(field(label).form!);
  await settle();
};
const listed = () => screen.getAllByRole('button', { name: /^Edit / }).map((row) => row.textContent);
const alert = () => screen.getByRole('alert').textContent;

beforeEach(() => {
  meals = ['Burgers', 'Chili', 'Tacos'].map((name, i) => ({ id: i + 1, name }));
  online = true;
  refusal = null;
  requests.length = 0;
  vi.stubGlobal('fetch', async (path: string, { method, body }: RequestInit) => {
    if (!online) throw new TypeError('Failed to fetch');
    const { name } = JSON.parse((body as string | undefined) ?? '{}') as { name: string };
    if (method !== 'GET') requests.push(`${method} ${path} ${name ?? ''}`.trim());
    if (refusal) return Response.json(refusal.body, { status: refusal.status });
    const id = Number(path.split('/').at(-1));
    if (method === 'POST') meals = [...meals, { id: 100 + meals.length, name }];
    if (method === 'PUT') meals = meals.map((meal) => (meal.id === id ? { id, name } : meal));
    if (method === 'DELETE') meals = meals.filter((meal) => meal.id !== id);
    return Response.json({ meals: [...meals].sort(byName) });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('adds several meals in a row without leaving the field', async () => {
  await show();
  field().focus();
  for (const name of ['Pasta bake', ' Fried  rice ']) {
    type(name);
    await submit();
    expect(field().value).toBe('');
    expect(document.activeElement).toBe(field());
  }
  expect(screen.getByRole('status').textContent).toBe('Fried rice added');
  expect(listed()).toEqual(['Burgers', 'Chili', 'Fried rice', 'Pasta bake', 'Tacos']);
});

test.each([
  ['', 'Enter a name for the meal.'],
  ['tacos', 'Tacos is already in the list.'],
  ['x'.repeat(61), 'Shorten the name to 60 characters. It has 61.'],
])('says what to correct in %j, and keeps it', async (name, message) => {
  await show();
  type(name);
  await submit();
  expect(alert()).toBe(message);
  expect(field().value).toBe(name);
  expect(field().getAttribute('aria-invalid')).toBe('true');
  expect(document.getElementById(field().getAttribute('aria-describedby')!)!.textContent).toBe(message);
  expect(requests).toEqual([]);
  type('Something else');
  expect(screen.queryByRole('alert')).toBeNull();
});

test('keeps what was entered when the hub cannot be reached', async () => {
  await show();
  online = false;
  type('Pasta bake');
  await submit();
  expect(alert()).toContain('Not saved, because the hub can’t be reached.');
  expect(field().value).toBe('Pasta bake');
  // The name is fine.
  expect(field().getAttribute('aria-invalid')).toBeNull();
  online = true;
  await submit();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(listed()).toContain('Pasta bake');
});

test('shows what the hub says when someone else was first', async () => {
  await show();
  refusal = { status: 400, body: { message: 'Pizza is already in the list.', field: 'name' } };
  type('pizza');
  await submit();
  expect(alert()).toBe('Pizza is already in the list.');
  expect(field().getAttribute('aria-invalid')).toBe('true');
});

test('renames a meal, and goes back to its row', async () => {
  await show();
  await press('Edit Chili');
  expect(document.activeElement).toBe(field('Name'));
  expect(field('Name').value).toBe('Chili');
  type('burgers', 'Name');
  await submit('Name');
  expect(alert()).toBe('Burgers is already in the list.');
  type('Turkey chili', 'Name');
  await submit('Name');
  expect(listed()).toEqual(['Burgers', 'Tacos', 'Turkey chili']);
  expect(screen.getByRole('status').textContent).toBe('Chili is now Turkey chili');
  expect(document.activeElement!.textContent).toBe('Turkey chili');
  expect(requests).toEqual(['PUT /api/meals/2 Turkey chili']);
});

test('confirms a rename that makes an earlier message outdated', async () => {
  await show();
  type('chili');
  await submit();
  expect(alert()).toBe('Chili is already in the list.');
  await press('Edit Chili');
  type('Turkey chili', 'Name');
  await submit('Name');
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByRole('status').textContent).toBe('Chili is now Turkey chili');
  expect(field().value).toBe('chili');
});

test('changes only the case of a name, and nothing at all when it is the same', async () => {
  await show();
  await press('Edit Chili');
  await submit('Name');
  expect(requests).toEqual([]);
  await press('Edit Chili');
  type('CHILI', 'Name');
  await submit('Name');
  expect(listed()).toEqual(['Burgers', 'CHILI', 'Tacos']);
});

test('keeps a new name that could not be saved', async () => {
  await show();
  await press('Edit Chili');
  online = false;
  type('Turkey chili', 'Name');
  await submit('Name');
  expect(alert()).toContain('Not saved');
  expect(field('Name').value).toBe('Turkey chili');
  await press('Cancel');
  expect(listed()).toEqual(['Burgers', 'Chili', 'Tacos']);
});

test('removes a meal only after asking', async () => {
  await show();
  await press('Edit Chili');
  await press('Remove from the list');
  expect(document.activeElement!.textContent).toBe('Remove Chili from the list?');
  expect(screen.getByText('Days that already have it for dinner keep it.')).toBeTruthy();
  await press('Keep');
  expect(requests).toEqual([]);
  await press('Edit Chili');
  await press('Remove from the list');
  online = false;
  await press('Remove');
  expect(alert()).toContain('Not saved');
  online = true;
  await press('Remove');
  expect(listed()).toEqual(['Burgers', 'Tacos']);
  expect(screen.getByRole('status').textContent).toBe('Chili removed');
  expect(document.activeElement!.textContent).toBe('Meals');
});

test('starts with an empty list', async () => {
  meals = [];
  await show();
  expect(screen.getByText('No meals yet')).toBeTruthy();
  type('Tacos');
  await submit();
  expect(screen.queryByText('No meals yet')).toBeNull();
  expect(listed()).toEqual(['Tacos']);
});

test('says so when the hub cannot be reached at first, and tries again', async () => {
  online = false;
  await show();
  expect(alert()).toContain('The hub can’t be reached.');
  expect(screen.queryByLabelText('Add a meal')).toBeNull();
  online = true;
  await press('Try again');
  expect(screen.queryByRole('alert')).toBeNull();
  expect(listed()).toHaveLength(3);
});

test('catches up when the phone comes back to the page', async () => {
  await show();
  meals = [...meals, { id: 9, name: 'Waffles' }];
  document.dispatchEvent(new Event('visibilitychange'));
  await settle();
  expect(listed()).toContain('Waffles');
});

test('adds once when the button is pressed twice', async () => {
  await show();
  type('Pizza');
  fireEvent.submit(field().form!);
  fireEvent.submit(field().form!);
  await settle();
  expect(requests).toEqual(['POST /api/meals Pizza']);
});
