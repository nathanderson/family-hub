import type { Meal } from './api.ts';

export const LONGEST_MEAL_NAME = 60;

/** What makes two names the same meal: neither case nor the way accents are encoded matters. */
export const mealKey = (name: string) => name.normalize('NFC').toLowerCase();

const order = new Intl.Collator('en', { numeric: true });
export const byName = (a: Meal, b: Meal) => order.compare(a.name, b.name);

/**
 * Tidies the name entered for a meal, or says what to correct. The hub and the phone page both use
 * this, so they agree.
 */
export function checkMealName(
  input: unknown,
  others: Meal[],
): { name: string } | { problem: string } {
  const name = typeof input === 'string' ? input.normalize('NFC').trim().replace(/\s+/g, ' ') : '';
  if (!name) return { problem: 'Enter a name for the meal.' };
  if (name.length > LONGEST_MEAL_NAME) {
    return { problem: `Shorten the name to ${LONGEST_MEAL_NAME} characters. It has ${name.length}.` };
  }
  const same = others.find((other) => mealKey(other.name) === mealKey(name));
  return same ? { problem: `${same.name} is already in the list.` } : { name };
}
