import { PERSON_COLORS, type Person, type PersonColor, type Refusal } from './api.ts';
import { checkName } from './names.ts';

/** Short enough to stand beside an event on the display. */
export const LONGEST_PERSON_NAME = 30;

/** The colors that nobody in the list has. */
export const freeColors = (people: readonly Person[]): PersonColor[] =>
  PERSON_COLORS.filter((color) => !people.some((person) => person.color === color));

/**
 * Tidies what was entered for a person, or says what to correct. The hub and the phone page both
 * use this, so they agree.
 */
export function checkPerson(
  input: { name: unknown; color: unknown },
  others: readonly Person[],
): Omit<Person, 'id'> | { refusal: Refusal } {
  // Also keeps the list from growing past the number of colors.
  if (freeColors(others).length === 0) {
    return { refusal: { message: 'The list is full. Remove someone to add someone else.' } };
  }
  const checked = checkName(input.name, others, { thing: 'person', longest: LONGEST_PERSON_NAME });
  if ('problem' in checked) return { refusal: { message: checked.problem, field: 'name' } };
  const color = PERSON_COLORS.find((color) => color === input.color);
  if (!color) return { refusal: { message: 'Choose a color.', field: 'color' } };
  const owner = others.find((other) => other.color === color);
  if (owner) {
    const name = color[0]!.toUpperCase() + color.slice(1);
    return {
      refusal: { message: `${name} is ${owner.name}’s now. Choose another color.`, field: 'color' },
    };
  }
  return { name: checked.name, color };
}
