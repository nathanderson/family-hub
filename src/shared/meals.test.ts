import { expect, test } from 'vitest';
import { byName, checkMealName } from './meals.ts';

const others = [{ id: 1, name: 'Tacos' }, { id: 2, name: 'Crème brûlée' }];

test('tidies a name', () => {
  expect(checkMealName('  Pasta   bake ', others)).toEqual({ name: 'Pasta bake' });
  expect(checkMealName('x'.repeat(60), others)).toEqual({ name: 'x'.repeat(60) });
});

test.each([
  ['', 'Enter a name for the meal.'],
  ['   ', 'Enter a name for the meal.'],
  [undefined, 'Enter a name for the meal.'],
  [7, 'Enter a name for the meal.'],
  ['x'.repeat(61), 'Shorten the name to 60 characters. It has 61.'],
  ['tacos', 'Tacos is already in the list.'],
  [' TACOS ', 'Tacos is already in the list.'],
  // Another case, and accents written as separate characters.
  ['CRÈME BRÛLÉE'.normalize('NFD'), 'Crème brûlée is already in the list.'],
])('says what is wrong with %j', (input, problem) => {
  expect(checkMealName(input, others)).toEqual({ problem });
});

test('sorts names as people do', () => {
  const names = ['pizza', 'Éclairs', 'Tacos', 'eggs', 'Zucchini', '10-bean soup', '2-bean soup'];
  expect(names.map((name, id) => ({ id, name })).sort(byName).map(({ name }) => name)).toEqual([
    '2-bean soup', '10-bean soup', 'Éclairs', 'eggs', 'pizza', 'Tacos', 'Zucchini',
  ]);
});
