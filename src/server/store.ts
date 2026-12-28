import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Dinner, Meal, Person, PersonColor } from '../shared/api.ts';
import { byName } from '../shared/meals.ts';
import { nameKey } from '../shared/names.ts';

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
];

function open(path: string, upgrades: string[]): DatabaseSync {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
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
  const links = db.prepare('SELECT calendar_key, person_id FROM calendar_link');
  const link = db.prepare(
    `INSERT INTO calendar_link (calendar_key, person_id) VALUES (?, ?)
     ON CONFLICT (calendar_key) DO UPDATE SET person_id = excluded.person_id`,
  );
  const unlink = db.prepare('DELETE FROM calendar_link WHERE calendar_key = ?');
  const unlinkAll = db.prepare('DELETE FROM calendar_link WHERE person_id = ?');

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

    /** Calendars linked to the person are linked to nobody afterwards. */
    removePerson(id: number): void {
      db.exec('BEGIN IMMEDIATE');
      try {
        unlinkAll.run(id);
        removePerson.run(id);
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },

    /** Finds the person that a calendar is linked to, by the calendar's name. */
    calendarLinks(): (calendar: string) => number | undefined {
      const found = new Map(
        links.all().map((row) => [row.calendar_key as string, row.person_id as number]),
      );
      return (calendar) => found.get(nameKey(calendar));
    },

    linkCalendar(calendar: string, personId: number): void {
      link.run(nameKey(calendar), personId);
    },

    unlinkCalendar(calendar: string): void {
      unlink.run(nameKey(calendar));
    },

    close: () => db.close(),
  };
}
