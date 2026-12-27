import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Dinner, Meal } from '../shared/api.ts';
import { byName, mealKey } from '../shared/meals.ts';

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

  return {
    /** The meals to choose from, in alphabetical order. */
    meals: (): Meal[] =>
      listed
        .all()
        .map(({ id, name }) => ({ id: id as number, name: name as string }))
        .sort(byName),

    /** Adds a meal, or lists one again that was removed. The name must not be listed already. */
    addMeal(name: string): void {
      const before = removed.get(mealKey(name));
      if (before) list.run(name, before.id!);
      else add.run(name, mealKey(name));
    },

    /** Returns false if the meal is not listed. The new name must not be listed already. */
    renameMeal: (id: number, name: string): boolean =>
      rename.run(name, mealKey(name), id).changes > 0,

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

    close: () => db.close(),
  };
}
