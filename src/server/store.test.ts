import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { expect, test } from 'vitest';
import type { HubState, ManageState } from '../shared/api.ts';
import { openStore, StoreError, UPGRADES } from './store.ts';

const newPath = () => join(mkdtempSync(join(tmpdir(), 'hub-store-')), 'data/hub.db');
const names = (store: ReturnType<typeof openStore>) => store.meals().map(({ name }) => name);
const idOf = (store: ReturnType<typeof openStore>, name: string) =>
  store.meals().find((meal) => meal.name === name)!.id;

test('keeps meals and dinners when it is opened again', () => {
  const path = newPath();
  const store = openStore(path);
  store.addMeal('Tacos');
  store.setDinner('2026-12-25', idOf(store, 'Tacos'));
  store.close();
  const again = openStore(path);
  expect(names(again)).toEqual(['Tacos']);
  expect(again.dinners('2026-12-25', '2026-12-25')).toEqual([
    { date: '2026-12-25', meal: { id: expect.any(Number), name: 'Tacos' } },
  ]);
  again.close();
});

test('replaces and clears a dinner, and gives a meal to several days', () => {
  const store = openStore(':memory:');
  for (const name of ['Tacos', 'Pizza']) store.addMeal(name);
  const planned = () =>
    store.dinners('2026-12-25', '2026-12-27').map(({ date, meal }) => `${date} ${meal.name}`);
  for (const day of ['2026-12-24', '2026-12-27', '2026-12-25']) {
    store.setDinner(day, idOf(store, 'Tacos'));
  }
  expect(planned()).toEqual(['2026-12-25 Tacos', '2026-12-27 Tacos']);
  store.setDinner('2026-12-25', idOf(store, 'Pizza'));
  store.clearDinner('2026-12-27');
  store.clearDinner('2026-12-26');
  expect(planned()).toEqual(['2026-12-25 Pizza']);
});

test('renames a meal on the days that have it', () => {
  const store = openStore(':memory:');
  store.addMeal('Tacoes');
  const id = idOf(store, 'Tacoes');
  store.setDinner('2026-12-25', id);
  expect(store.renameMeal(id, 'Tacos')).toBe(true);
  expect(store.dinners('2026-12-25', '2026-12-25')[0]!.meal).toEqual({
    id,
    name: 'Tacos',
  });
  expect(store.renameMeal(id, 'TACOS')).toBe(true);
  expect(store.renameMeal(id + 1, 'Nothing')).toBe(false);
});

test('removes a meal without changing dinners, and lists it again', () => {
  const store = openStore(':memory:');
  store.addMeal('Tacos');
  const id = idOf(store, 'Tacos');
  store.setDinner('2026-12-25', id);
  expect(store.removeMeal(id)).toBe(true);
  expect(store.removeMeal(id)).toBe(false);
  expect(store.renameMeal(id, 'Other')).toBe(false);
  expect(store.meals()).toEqual([]);
  expect(store.dinners('2026-12-25', '2026-12-25')[0]!.meal.name).toBe('Tacos');
  store.addMeal('tacos');
  expect(store.meals()).toEqual([{ id, name: 'tacos' }]);
});

test('lets a meal take the name of one that was removed', () => {
  const store = openStore(':memory:');
  store.addMeal('Tacos');
  store.removeMeal(idOf(store, 'Tacos'));
  store.addMeal('Tacoes');
  store.renameMeal(idOf(store, 'Tacoes'), 'Tacos');
  store.removeMeal(idOf(store, 'Tacos'));
  store.addMeal('Tacos');
  expect(names(store)).toEqual(['Tacos']);
});

test('never lists two meals with the same name', () => {
  const store = openStore(':memory:');
  store.addMeal('Crème brûlée');
  expect(() => store.addMeal('CRÈME BRÛLÉE')).toThrow();
});

test('upgrades older data and keeps it, once', () => {
  const path = newPath();
  const store = openStore(path);
  store.addMeal('Tacos');
  store.close();
  const next = [...UPGRADES, `ALTER TABLE meal ADD COLUMN note TEXT NOT NULL DEFAULT 'none'`];
  for (let i = 0; i < 2; i++) {
    const upgraded = openStore(path, next);
    expect(names(upgraded)).toEqual(['Tacos']);
    upgraded.close();
  }
});

test('adds people to data that has only meals and dinners', () => {
  const path = newPath();
  const old = new DatabaseSync(path.replace('data/hub.db', 'old.db'));
  old.exec(`${UPGRADES[0]}; PRAGMA user_version = 1;
    INSERT INTO meal (id, name, key) VALUES (3, 'Tacos', 'tacos');
    INSERT INTO dinner VALUES ('2026-12-25', 3);`);
  old.close();
  const store = openStore(path.replace('data/hub.db', 'old.db'));
  expect(store.dinners('2026-12-25', '2026-12-25')).toEqual([
    { date: '2026-12-25', meal: { id: 3, name: 'Tacos' } },
  ]);
  expect(names(store)).toEqual(['Tacos']);
  expect(store.people()).toEqual([]);
  store.addPerson({ name: 'Reese', color: 'lime' });
  expect(store.people()).toEqual([{ id: 1, name: 'Reese', color: 'lime' }]);
  store.close();
});

test('keeps people in the order they were added, and their links, when opened again', () => {
  const path = newPath();
  const store = openStore(path);
  store.addPerson({ name: 'Reese', color: 'lime' });
  store.addPerson({ name: 'Colby', color: 'green' });
  store.linkCalendar('FCW Schedule', 1);
  store.close();
  const again = openStore(path);
  expect(again.people().map(({ name }) => name)).toEqual(['Reese', 'Colby']);
  expect(again.calendarLinks()('fcw schedule')).toBe(1);
  expect(again.calendarLinks()('Work')).toBeUndefined();
  again.close();
});

test('never gives two people the same name or color', () => {
  const store = openStore(':memory:');
  store.addPerson({ name: 'Zoë', color: 'lime' });
  store.addPerson({ name: 'Colby', color: 'green' });
  expect(() => store.addPerson({ name: 'ZOË'.normalize('NFD'), color: 'teal' })).toThrow();
  expect(() => store.addPerson({ name: 'Noa', color: 'lime' })).toThrow();
  expect(() => store.changePerson(2, { name: 'Colby', color: 'lime' })).toThrow();
  expect(store.changePerson(2, { name: 'COLBY', color: 'green' })).toBe(true);
  expect(store.changePerson(9, { name: 'Noa', color: 'teal' })).toBe(false);
});

test('unlinks the calendars of a person who is removed, and no others', () => {
  const store = openStore(':memory:');
  store.addPerson({ name: 'Reese', color: 'lime' });
  store.addPerson({ name: 'Colby', color: 'green' });
  store.linkCalendar('Soccer', 1);
  store.linkCalendar('School', 1);
  store.linkCalendar('School', 2);
  store.removePerson(1, '2026-12-28');
  store.removePerson(1, '2026-12-28');
  const personOf = store.calendarLinks();
  expect([personOf('Soccer'), personOf('School')]).toEqual([undefined, 2]);
  expect(store.people().map(({ name }) => name)).toEqual(['Colby']);
  store.unlinkCalendar('School');
  store.unlinkCalendar('School');
  expect(store.calendarLinks()('School')).toBeUndefined();
});

const trash = {
  name: 'Take out the trash',
  personIds: [] as number[],
  turns: null as 'week' | null,
  turnsFrom: '2026-12-29',
  partOfDay: null,
  schedule: { every: 'week' as const, weeks: 2, on: ['tue' as const] },
  carryOver: true,
  startsOn: '2026-12-29',
};

test('adds tasks to data that has meals, dinners, people and links', () => {
  const path = newPath().replace('data/hub.db', 'old.db');
  const old = new DatabaseSync(path);
  old.exec(`${UPGRADES[0]}; ${UPGRADES[1]}; PRAGMA user_version = 2;
    INSERT INTO meal (id, name, key) VALUES (3, 'Tacos', 'tacos');
    INSERT INTO dinner VALUES ('2026-12-25', 3);
    INSERT INTO person VALUES (2, 'Reese', 'reese', 'lime');
    INSERT INTO calendar_link VALUES ('soccer', 2);`);
  old.close();
  const store = openStore(path);
  expect(names(store)).toEqual(['Tacos']);
  expect(store.dinners('2026-12-25', '2026-12-25')).toHaveLength(1);
  expect(store.people()).toEqual([{ id: 2, name: 'Reese', color: 'lime' }]);
  expect(store.calendarLinks()('Soccer')).toBe(2);
  expect(store.tasks()).toEqual([]);
  store.addTask({ ...trash, personIds: [2] });
  store.close();
  const again = openStore(path);
  expect(again.tasks()).toEqual([{ ...trash, id: 1, personIds: [2] }]);
  again.close();
});

test('turns chores into tasks, with their people, turns and completions', () => {
  const path = newPath().replace('data/hub.db', 'chores.db');
  const old = new DatabaseSync(path);
  old.exec(`${UPGRADES[0]}; ${UPGRADES[1]}; ${UPGRADES[2]}; PRAGMA user_version = 3;
    INSERT INTO person VALUES (2, 'Reese', 'reese', 'lime'), (3, 'Colby', 'colby', 'green');`);
  const columns = (table: string) =>
    old.prepare(`SELECT name FROM pragma_table_info('${table}')`).all().map(({ name }) => name);
  expect(columns('chore_person')).toContain('chore_id');
  old.close();
  // Written by this version, then put back as version 3 had it.
  const between = new DatabaseSync(path);
  between.exec(`${UPGRADES[3]}; PRAGMA user_version = 4;`);
  between.close();
  const store = openStore(path);
  const turns = { ...trash, personIds: [3, 2], turns: 'time' as const };
  store.addTask(turns);
  const completion = { dueOn: '2026-12-29', since: '2026-12-29', completedOn: '2026-12-30' };
  store.completeTask(1, completion);
  store.close();
  const back = new DatabaseSync(path);
  back.exec(`UPDATE task SET turns = 'chore' WHERE turns = 'time';
    ALTER TABLE completion RENAME COLUMN task_id TO chore_id;
    ALTER TABLE task_person RENAME COLUMN task_id TO chore_id;
    ALTER TABLE task_person RENAME TO chore_person;
    ALTER TABLE task RENAME TO chore;
    PRAGMA user_version = 3;`);
  back.close();
  const upgraded = openStore(path);
  expect(upgraded.tasks()).toEqual([{ ...turns, id: 1 }]);
  expect(upgraded.completions().get(1)).toEqual(completion);
  upgraded.removeTask(1);
  expect(upgraded.completions().size).toBe(0);
  upgraded.close();
});

test('changes and removes a task, with its completions', () => {
  const store = openStore(':memory:');
  store.addTask(trash);
  const changed = {
    ...trash,
    name: 'Trash',
    partOfDay: 'evening' as const,
    carryOver: false,
  };
  expect(store.changeTask(1, changed)).toBe(true);
  expect(store.changeTask(2, changed)).toBe(false);
  expect(store.tasks()).toEqual([{ ...changed, id: 1 }]);
  store.completeTask(1, { dueOn: '2026-12-29', since: '2026-12-29', completedOn: '2026-12-29' });
  store.removeTask(1);
  store.removeTask(1);
  expect(store.tasks()).toEqual([]);
  // A new task can get the same id, and must not start out as done.
  store.addTask(trash);
  expect(store.completions().size).toBe(0);
});

test('gives the latest completion, and the one before after undoing it', () => {
  const store = openStore(':memory:');
  store.addTask(trash);
  const first = { dueOn: '2026-12-29', since: '2026-12-15', completedOn: '2026-12-31' };
  const second = { dueOn: '2027-01-12', since: '2027-01-12', completedOn: '2027-01-12' };
  store.completeTask(1, second);
  store.completeTask(1, first);
  store.completeTask(1, { ...second, completedOn: '2027-01-13' });
  expect(store.completions().get(1)).toEqual(second);
  store.uncompleteTask(1, second.dueOn);
  store.uncompleteTask(1, second.dueOn);
  expect(store.completions().get(1)).toEqual(first);
});

test('leaves the tasks of a person who is removed to anyone', () => {
  const store = openStore(':memory:');
  store.addPerson({ name: 'Reese', color: 'lime' });
  store.addPerson({ name: 'Colby', color: 'green' });
  store.linkCalendar('Soccer', 1);
  store.addTask({ ...trash, name: 'A', personIds: [1] });
  store.addTask({ ...trash, name: 'B', personIds: [2] });
  store.removePerson(1, '2026-12-28');
  expect(store.tasks().map(({ name, personIds }) => [name, personIds])).toEqual([
    ['A', []],
    ['B', [2]],
  ]);
});

test('keeps the order of turns, and goes on without a person who is removed', () => {
  const store = openStore(':memory:');
  store.addPerson({ name: 'Reese', color: 'lime' });
  store.addPerson({ name: 'Colby', color: 'green' });
  store.addPerson({ name: 'Noa', color: 'violet' });
  const inTurns = { ...trash, schedule: { every: 'day' as const }, turns: 'week' as const };
  store.addTask({ ...inTurns, personIds: [3, 1, 2] });
  expect(store.tasks()).toEqual([{ ...inTurns, id: 1, personIds: [3, 1, 2] }]);
  store.changeTask(1, { ...inTurns, personIds: [2, 3, 1] });
  expect(store.tasks()[0]!.personIds).toEqual([2, 3, 1]);
  store.removePerson(3, '2026-12-29');
  expect(store.tasks()[0]).toMatchObject({ personIds: [2, 1], turns: 'week' });
  store.removePerson(2, '2026-12-29');
  expect(store.tasks()[0]).toMatchObject({ personIds: [1], turns: null });
  store.removePerson(1, '2026-12-29');
  expect(store.tasks()[0]).toMatchObject({ personIds: [], turns: null });
});

test('changes nothing when an upgrade fails halfway', () => {
  const path = newPath();
  const store = openStore(path);
  store.addMeal('Tacos');
  store.close();
  expect(() => openStore(path, [...UPGRADES, 'DROP TABLE dinner; DROP TABLE nothing'])).toThrow(
    StoreError,
  );
  const same = openStore(path);
  expect(names(same)).toEqual(['Tacos']);
  expect(same.dinners('2026-01-01', '2026-12-31')).toEqual([]);
  same.close();
});

function expectRefused(path: string, message: string) {
  const before = readFileSync(path);
  const attempt = () => openStore(path);
  expect(attempt).toThrow(StoreError);
  expect(attempt).toThrow(path);
  expect(attempt).toThrow(message);
  expect(readFileSync(path).equals(before)).toBe(true);
  expect(existsSync(`${path}-wal`)).toBe(false);
}

test('refuses a file that is not its data, and leaves it alone', () => {
  const path = newPath();
  openStore(path).close();
  writeFileSync(path, 'This is not a database. '.repeat(400));
  expectRefused(path, 'cannot be used');
});

test('refuses damaged data, and leaves it alone', () => {
  const path = newPath();
  const store = openStore(path);
  for (let i = 0; i < 500; i++) store.addMeal(`Meal number ${i} with a fairly long name`);
  store.close();
  const bytes = readFileSync(path);
  // Everything after the first page, which says what the file is.
  bytes.fill(0x5a, 4096 * 2, 4096 * 6);
  writeFileSync(path, bytes);
  expectRefused(path, 'cannot be used');
});

test('refuses data from a newer version, and leaves it alone', () => {
  const path = newPath();
  openStore(path).close();
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA user_version = ${UPGRADES.length + 1}`);
  db.close();
  expectRefused(path, 'newer version of the hub');
});

test('has every saved change after the hub is killed', async () => {
  const path = newPath();
  const start = async () => {
    const hub = spawn(process.execPath, ['tests/fixtures/storing-hub.ts', path], {
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    const [output] = (await once(hub.stdout, 'data')) as [Buffer];
    const address = output.toString().trim();
    const ask = async <T>(method: string, path: string, body?: object) => {
      const response = await fetch(address + path, {
        method,
        headers: { origin: address, 'content-type': 'application/json' },
        ...(body && { body: JSON.stringify(body) }),
      });
      expect(response.status).toBe(200);
      return (await response.json()) as T;
    };
    const kill = async () => {
      const exit = once(hub, 'exit');
      hub.kill('SIGKILL');
      await exit;
    };
    return { ask, kill };
  };

  const first = await start();
  const { meals } = await first.ask<ManageState>('POST', '/api/meals', {
    name: 'Tacos',
  });
  const date = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
  }).format();
  await first.ask('PUT', `/api/dinners/${date}`, { mealId: meals[0]!.id });
  await first.kill();

  const second = await start();
  const state = await second.ask<HubState>('GET', '/api/state');
  await second.kill();
  expect(state.dinners).toEqual([{ date, meal: meals[0] }]);
});
