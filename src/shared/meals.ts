import type { Meal } from './api.ts';
import { checkName } from './names.ts';

export const LONGEST_MEAL_NAME = 60;

const order = new Intl.Collator('en', { numeric: true });
export const byName = (a: Meal, b: Meal) => order.compare(a.name, b.name);

/**
 * Tidies the name entered for a meal, or says what to correct. The hub and the phone page both use
 * this, so they agree.
 */
export const checkMealName = (input: unknown, others: Meal[]) =>
  checkName(input, others, { thing: 'meal', longest: LONGEST_MEAL_NAME });
