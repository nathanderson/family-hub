import { chmodSync, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Task, Dinner, Meal, Person, PersonColor, Schedule } from '../shared/api.ts';
import { byNameAndPart, withoutPerson, type Completion } from '../shared/tasks.ts';
import { byName } from '../shared/meals.ts';
import { nameKey } from '../shared/names.ts';
import type { CalendarConfig } from './config.ts';

export interface StoredCalendar {
  id: number;
  name: string;
  /** Often a secret: whoever has it can read the calendar. Never log it or send it to a page. */
  url: string;
  personId: number | null;
}

/** A problem with the stored data that stops the hub, with a message for the household. */
export class StoreError extends Error {}

/**
 * Each entry upgrades the data by one version, and the number of entries is the current version.
 * Never change an entry that has been released. Add another instead.
 */
export const UPGRADES = [
  // A meal that is no longer listed stays for the days that have it.
  `CREATE TABLE meal (
     id INTEGER PRIMARY KEY,
     name TEXT NOT NULL,
     key TEXT NOT NULL,
     listed INTEGER NOT NULL DEFAULT 1
   ) STRICT;
   CREATE UNIQUE INDEX listed_meal ON meal (key) WHERE listed = 1;
   CREATE TABLE dinner (
     date TEXT PRIMARY KEY,
     meal_id INTEGER NOT NULL REFERENCES meal (id)
   ) STRICT;`,
  // Calendars are in the configuration, so links name them. Their addresses must not be kept here.
  `CREATE TABLE person (
     id INTEGER PRIMARY KEY,
     name TEXT NOT NULL,
     key TEXT NOT NULL UNIQUE,
     color TEXT NOT NULL UNIQUE
   ) STRICT;
   CREATE TABLE calendar_link (
     calendar_key TEXT PRIMARY KEY,
     person_id INTEGER NOT NULL REFERENCES person (id)
   ) STRICT;`,
  // Undoing a completion makes a chore as overdue as it was, so earlier ones are kept.
  `CREATE TABLE chore (
     id INTEGER PRIMARY KEY,
     name TEXT NOT NULL,
     turns TEXT,
     turns_from TEXT NOT NULL,
     part_of_day TEXT,
     schedule TEXT NOT NULL,
     carry_over INTEGER NOT NULL,
     starts_on TEXT NOT NULL
   ) STRICT;
   CREATE TABLE chore_person (
     chore_id INTEGER NOT NULL REFERENCES chore (id),
     person_id INTEGER NOT NULL REFERENCES person (id),
     position INTEGER NOT NULL,
     PRIMARY KEY (chore_id, person_id)
   ) STRICT;
   CREATE TABLE completion (
     chore_id INTEGER NOT NULL REFERENCES chore (id),
     due_on TEXT NOT NULL,
     since TEXT NOT NULL,
     completed_on TEXT NOT NULL,
     PRIMARY KEY (chore_id, due_on)
   ) STRICT;`,
  // Chores became tasks. Older versions do not know tasks without a due date.
  `ALTER TABLE chore RENAME TO task;
   ALTER TABLE chore_person RENAME TO task_person;
   ALTER TABLE task_person RENAME COLUMN chore_id TO task_id;
   ALTER TABLE completion RENAME COLUMN chore_id TO task_id;
   UPDATE task SET turns = 'time' WHERE turns = 'chore';`,
  // Calendars moved here from the configuration. Links are part of them, and calendar_link is only
  // read when they are copied. An id is never used again, so that an old page cannot change
  // another calendar.
  `CREATE TABLE calendar (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     name TEXT NOT NULL,
     key TEXT NOT NULL UNIQUE,
     url TEXT NOT NULL,
     person_id INTEGER REFERENCES person (id)
   ) STRICT;
   CREATE TABLE calendar_import (imported_on TEXT NOT NULL) STRICT;`,
];

/** The number of upgrades that data with calendars has had. */
const WITH_CALENDARS = 5;

/** Reads only the calendars, and leaves the file as it is. For looking at the hub's from outside. */
export function readCalendars(path: string): StoredCalendar[] {
  const missing = `There are no calendars in ${path} yet. Start or deploy this version of the hub first.`;
  if (!existsSync(path)) throw new StoreError(missing);
  const db = new DatabaseSync(path, { readOnly: true, timeout: 5_000 });
  try {
    const version = db.prepare('PRAGMA user_version').get()!.user_version as number;
    if (version < WITH_CALENDARS) throw new StoreError(missing);
    return calendarsIn(db)();
  } finally {
    db.close();
  }
}

function calendarsIn(db: DatabaseSync): () => StoredCalendar[] {
  const calendars = db.prepare('SELECT id, name, url, person_id FROM calendar ORDER BY id');
  return () =>
    calendars.all().map((row) => ({
      id: row.id as number,
      name: row.name as string,
      url: row.url as string,
      personId: row.person_id as number | null,
    }));
}

function open(path: string, upgrades: string[]): DatabaseSync {
  if (path !== ':memory:') {
    mkdirSync(dirname(path), { recursive: true });
    // Holds secret addresses, as do the copies beside it. Other accounts can open none of them.
    chmodSync(dirname(path), 0o700);
  }
  const db = new DatabaseSync(path, { timeout: 5_000 });
  try {
    // Nothing may be written before it is certain that the data can be read.
    const [check] = Object.values(db.prepare('PRAGMA quick_check(1)').get()!);
    if (check !== 'ok') throw new Error(String(check));
    const version = db.prepare('PRAGMA user_version').get()!.user_version as number;
    if (version > upgrades.length) {
      throw new StoreError(
        `The stored data in ${path} is from a newer version of the hub. Update the hub, or restore a backup from before the update.`,
      );
    }
    // With these, a change that was saved survives a crash and a power cut.
    db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL;');
    for (const [i, upgrade] of upgrades.entries()) {
      if (i < version) continue;
      db.exec(`BEGIN IMMEDIATE; ${upgrade}; PRAGMA user_version = ${i + 1}; COMMIT;`);
    }
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

export type Store = ReturnType<typeof openStore>;

/** Opens what the family has entered, creating the file the first time. */
export function openStore(path: string, upgrades = UPGRADES) {
  let db: DatabaseSync;
  try {
    db = open(path, upgrades);
  } catch (error) {
    if (error instanceof StoreError) throw error;
    throw new StoreError(
      `The stored data in ${path} cannot be used: ${(error as Error).message}. The file has been left as it is. To go back to a backup, see docs/setup.md.`,
    );
  }

  const listed = db.prepare('SELECT id, name FROM meal WHERE listed = 1');
  const removed = db.prepare(
    'SELECT id FROM meal WHERE listed = 0 AND key = ? ORDER BY id DESC LIMIT 1',
  );
  const add = db.prepare('INSERT INTO meal (name, key) VALUES (?, ?)');
  const list = db.prepare('UPDATE meal SET name = ?, listed = 1 WHERE id = ?');
  const rename = db.prepare('UPDATE meal SET name = ?, key = ? WHERE id = ? AND listed = 1');
  const remove = db.prepare('UPDATE meal SET listed = 0 WHERE id = ? AND listed = 1');
  const dinners = db.prepare(
    `SELECT date, id, name FROM dinner JOIN meal ON id = meal_id
     WHERE date BETWEEN ? AND ? ORDER BY date`,
  );
  const setDinner = db.prepare(
    `INSERT INTO dinner (date, meal_id) VALUES (?, ?)
     ON CONFLICT (date) DO UPDATE SET meal_id = excluded.meal_id`,
  );
  const clearDinner = db.prepare('DELETE FROM dinner WHERE date = ?');
  const people = db.prepare('SELECT id, name, color FROM person ORDER BY id');
  const addPerson = db.prepare('INSERT INTO person (name, key, color) VALUES (?, ?, ?)');
  const changePerson = db.prepare('UPDATE person SET name = ?, key = ?, color = ? WHERE id = ?');
  const removePerson = db.prepare('DELETE FROM person WHERE id = ?');
  const addCalendar = db.prepare(
    'INSERT INTO calendar (name, key, url, person_id) VALUES (?, ?, ?, ?)',
  );
  const changeCalendar = db.prepare(
    'UPDATE calendar SET name = ?, key = ?, url = coalesce(?, url), person_id = ? WHERE id = ?',
  );
  const removeCalendar = db.prepare('DELETE FROM calendar WHERE id = ?');
  const unlinkAll = db.prepare('UPDATE calendar SET person_id = NULL WHERE person_id = ?');
  const imported = db.prepare('SELECT 1 FROM calendar_import');
  const setImported = db.prepare('INSERT INTO calendar_import VALUES (?)');
  const links = db.prepare('SELECT calendar_key, person_id FROM calendar_link');
  const clearLinks = db.prepare('DELETE FROM calendar_link');
  const tasks = db.prepare('SELECT * FROM task');
  const addTask = db.prepare(
    `INSERT INTO task (name, turns, turns_from, part_of_day, schedule, carry_over, starts_on)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  const changeTask = db.prepare(
    `UPDATE task SET name = ?, turns = ?, turns_from = ?, part_of_day = ?, schedule = ?,
     carry_over = ?, starts_on = ? WHERE id = ?`,
  );
  const removeTask = db.prepare('DELETE FROM task WHERE id = ?');
  const taskPeople = db.prepare(
    'SELECT task_id, person_id FROM task_person ORDER BY task_id, position',
  );
  const addTaskPerson = db.prepare(
    'INSERT INTO task_person (task_id, person_id, position) VALUES (?, ?, ?)',
  );
  const clearTaskPeople = db.prepare('DELETE FROM task_person WHERE task_id = ?');
  // SQLite takes the other columns from the row that has the maximum.
  const completions = db.prepare(
    'SELECT task_id, max(due_on) AS due_on, since, completed_on FROM completion GROUP BY task_id',
  );
  const complete = db.prepare(
    `INSERT INTO completion (task_id, due_on, since, completed_on) VALUES (?, ?, ?, ?)
     ON CONFLICT (task_id, due_on) DO NOTHING`,
  );
  const uncomplete = db.prepare('DELETE FROM completion WHERE task_id = ? AND due_on = ?');
  const forgetCompletions = db.prepare('DELETE FROM completion WHERE task_id = ?');

  const values = (task: Omit<Task, 'id'>) =>
    [
      task.name,
      task.turns,
      task.turnsFrom,
      task.partOfDay,
      JSON.stringify(task.schedule),
      Number(task.carryOver),
      task.startsOn,
    ] as const;

  /** Makes all of the changes or, if one fails, none. */
  function together(change: () => void) {
    db.exec('BEGIN IMMEDIATE');
    try {
      change();
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function setTaskPeople(id: number | bigint, personIds: readonly number[]) {
    clearTaskPeople.run(id);
    for (const [position, personId] of personIds.entries()) {
      addTaskPerson.run(id, personId, position);
    }
  }

  function allTasks(): Task[] {
    const personIds = new Map<number, number[]>();
    for (const row of taskPeople.all()) {
      const id = row.task_id as number;
      personIds.set(id, [...(personIds.get(id) ?? []), row.person_id as number]);
    }
    return tasks
      .all()
      .map((row) => ({
        id: row.id as number,
        name: row.name as string,
        personIds: personIds.get(row.id as number) ?? [],
        turns: row.turns as Task['turns'],
        turnsFrom: row.turns_from as string,
        partOfDay: row.part_of_day as Task['partOfDay'],
        schedule: JSON.parse(row.schedule as string) as Schedule,
        carryOver: row.carry_over === 1,
        startsOn: row.starts_on as string,
      }))
      .sort(byNameAndPart);
  }

  return {
    /** The meals to choose from, in alphabetical order. */
    meals: (): Meal[] =>
      listed
        .all()
        .map(({ id, name }) => ({ id: id as number, name: name as string }))
        .sort(byName),

    /** Adds a meal, or lists one again that was removed. The name must not be listed already. */
    addMeal(name: string): void {
      const before = removed.get(nameKey(name));
      if (before) list.run(name, before.id!);
      else add.run(name, nameKey(name));
    },

    /** Returns false if the meal is not listed. The new name must not be listed already. */
    renameMeal: (id: number, name: string): boolean =>
      rename.run(name, nameKey(name), id).changes > 0,

    /** Returns false if the meal is not listed. Days that have it keep it. */
    removeMeal: (id: number): boolean => remove.run(id).changes > 0,

    /** The dinners from one date to another, both included. */
    dinners: (from: string, to: string): Dinner[] =>
      dinners.all(from, to).map(({ date, id, name }) => ({
        date: date as string,
        meal: { id: id as number, name: name as string },
      })),

    setDinner(date: string, mealId: number): void {
      setDinner.run(date, mealId);
    },

    clearDinner(date: string): void {
      clearDinner.run(date);
    },

    /** The family, in the order they were added. */
    people: (): Person[] =>
      people.all().map(({ id, name, color }) => ({
        id: id as number,
        name: name as string,
        color: color as PersonColor,
      })),

    /** Neither the name nor the color may be someone else's. */
    addPerson({ name, color }: Omit<Person, 'id'>): void {
      addPerson.run(name, nameKey(name), color);
    },

    /** Returns false if there is no such person. The same rules apply as for adding. */
    changePerson: (id: number, { name, color }: Omit<Person, 'id'>): boolean =>
      changePerson.run(name, nameKey(name), color, id).changes > 0,

    /**
     * Calendars linked to the person are linked to nobody afterwards. Their tasks are for anyone,
     * or for the others who take turns.
     */
    removePerson: (id: number, today: string): void =>
      together(() => {
        unlinkAll.run(id);
        for (const task of allTasks()) {
          if (!task.personIds.includes(id)) continue;
          const changed = withoutPerson(task, id, today);
          changeTask.run(...values(changed), task.id);
          setTaskPeople(task.id, changed.personIds);
        }
        removePerson.run(id);
      }),

    /** In alphabetical order. */
    tasks: allTasks,

    addTask: (task: Omit<Task, 'id'>): void =>
      together(() => {
        setTaskPeople(addTask.run(...values(task)).lastInsertRowid, task.personIds);
      }),

    /** Returns false if there is no such task. */
    changeTask(id: number, task: Omit<Task, 'id'>): boolean {
      let found = false;
      together(() => {
        found = changeTask.run(...values(task), id).changes > 0;
        if (found) setTaskPeople(id, task.personIds);
      });
      return found;
    },

    removeTask: (id: number): void =>
      together(() => {
        forgetCompletions.run(id);
        clearTaskPeople.run(id);
        removeTask.run(id);
      }),

    /** The completion of each task that has the latest due date, by the task's id. */
    completions: (): Map<number, Completion> =>
      new Map(
        completions.all().map((row) => [
          row.task_id as number,
          {
            dueOn: row.due_on as string,
            since: row.since as string,
            completedOn: row.completed_on as string,
          },
        ]),
      ),

    /** Can be repeated. */
    completeTask(id: number, { dueOn, since, completedOn }: Completion): void {
      complete.run(id, dueOn, since, completedOn);
    },

    uncompleteTask(id: number, dueOn: string): void {
      uncomplete.run(id, dueOn);
    },

    /** In the order they were added. */
    calendars: calendarsIn(db),

    /** Returns its id. The name must not be another calendar's. */
    addCalendar: ({ name, url, personId }: Omit<StoredCalendar, 'id'>): number =>
      Number(addCalendar.run(name, nameKey(name), url, personId).lastInsertRowid),

    /** Returns false if there is no such calendar. Without an address, it keeps the one it has. */
    changeCalendar: (
      id: number,
      { name, url, personId }: Omit<StoredCalendar, 'id' | 'url'> & { url?: string | undefined },
    ): boolean => changeCalendar.run(name, nameKey(name), url ?? null, personId, id).changes > 0,

    removeCalendar(id: number): void {
      removeCalendar.run(id);
    },

    /**
     * Copies the calendars that used to be in the configuration, with their links to people. Does
     * so only once, and does not even read them after that.
     */
    importCalendars(read: () => CalendarConfig[], today: string): void {
      if (imported.get()) return;
      const calendars = read();
      together(() => {
        const personOf = new Map(
          links.all().map((row) => [row.calendar_key as string, row.person_id as number]),
        );
        for (const { name, url } of calendars) {
          addCalendar.run(name, nameKey(name), url, personOf.get(nameKey(name)) ?? null);
        }
        clearLinks.run();
        setImported.run(today);
      });
    },

    close: () => db.close(),
  };
}
