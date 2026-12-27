import { expect, test } from 'vitest';
import type { Person } from '../shared/api.ts';
import { eventPeople } from './event-people.ts';

const family = ['Nathan', 'Lindsey', 'Reese', 'Colby', 'Noa'];
const people = (names: string[]) => names.map((name, id) => ({ id, name, color: 'teal' }) as Person);

/** The names of the people an event belongs to. */
function whose(title: string, linkedTo: (string | undefined)[] = [undefined], names = family) {
  const ids = linkedTo.map((name) => (name === undefined ? undefined : names.indexOf(name)));
  return eventPeople(title, ids, people(names)).map((id) => names[id]);
}

test('gives every event of a linked calendar to its person, whatever the title says', () => {
  expect(whose('Quarterly review', ['Nathan'])).toEqual(['Nathan']);
  expect(whose('Reese dentist', ['Nathan'])).toEqual(['Nathan']);
});

test('gives an event on several calendars to the people of all that are linked', () => {
  expect(whose('Dinner', ['Lindsey', 'Nathan'])).toEqual(['Nathan', 'Lindsey']);
  expect(whose('Dinner', ['Nathan', 'Nathan'])).toEqual(['Nathan']);
  expect(whose('Reese recital', ['Nathan', undefined])).toEqual(['Nathan']);
  expect(whose('Reese recital', [undefined, undefined])).toEqual(['Reese']);
});

test.each([
  ['Reese FCW game', ['Reese']],
  ['Reese & Colby dentist', ['Reese', 'Colby']],
  ['Colby/Reese: dentist', ['Reese', 'Colby']],
  ['REESE’S recital', ['Reese']],
  ["reese's recital", ['Reese']],
  ['Pick up (Noa)', ['Noa']],
  ['Noa', ['Noa']],
  ["Noah's party", []],
  ['Noah and Noa', ['Noa']],
  ['Reeses cups', []],
  ['Noa2 test', []],
  ['Winter break', []],
])('finds the people named in %j', (title, names) => {
  expect(whose(title)).toEqual(names);
});

test('finds accented names, however they are encoded', () => {
  const names = ['Zoë', 'Ana', 'Élodie'];
  expect(whose('ZOË piano'.normalize('NFD'), undefined, names)).toEqual(['Zoë']);
  expect(whose('élodie, Ana', undefined, names)).toEqual(['Ana', 'Élodie']);
  // Not at the edge of a word, though \b would say so.
  expect(whose('Anaïs swims', undefined, names)).toEqual([]);
  expect(whose('Éana', undefined, names)).toEqual([]);
});

test('takes names of two words, and punctuation, literally', () => {
  const names = ['Grandma Jo', 'J.R.', 'Al (dad)'];
  expect(whose('Lunch with Grandma Jo', undefined, names)).toEqual(['Grandma Jo']);
  expect(whose('Grandma visits', undefined, names)).toEqual([]);
  expect(whose('J.R. swims', undefined, names)).toEqual(['J.R.']);
  expect(whose('JKRS', undefined, names)).toEqual([]);
  expect(whose('Al (dad) away', undefined, names)).toEqual(['Al (dad)']);
});

test('gives events to nobody when there are no people', () => {
  expect(whose('Reese FCW game', undefined, [])).toEqual([]);
});
