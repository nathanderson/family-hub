import type { Person } from '../shared/api.ts';
import { nameKey } from '../shared/names.ts';

const ENDS_IN_WORD = /[\p{L}\p{M}\p{N}]$/u;
const STARTS_WITH_WORD = /^[\p{L}\p{M}\p{N}]/u;

/** Whether a title has the name as words of its own. `\b` would split words at accented letters. */
function hasName(title: string, name: string): boolean {
  for (let at = title.indexOf(name); at >= 0; at = title.indexOf(name, at + 1)) {
    const before = title.slice(0, at);
    const after = title.slice(at + name.length);
    if (!ENDS_IN_WORD.test(before) && !STARTS_WITH_WORD.test(after)) return true;
  }
  return false;
}

/**
 * Whose an event is, in the order of the list of people. It belongs to the people that its
 * calendars are linked to. Only if none of them is linked does its title count.
 */
export function eventPeople(
  title: string,
  linkedTo: readonly (number | undefined)[],
  people: readonly Person[],
): number[] {
  const isLinked = linkedTo.some((id) => id !== undefined);
  const key = nameKey(title);
  return people
    .filter(({ id, name }) => (isLinked ? linkedTo.includes(id) : hasName(key, nameKey(name))))
    .map(({ id }) => id);
}
