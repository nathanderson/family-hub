/** What makes two names the same: neither case nor the way accents are encoded matters. */
export const nameKey = (name: string) => name.normalize('NFC').toLowerCase();

/** Tidies a name that someone entered for a thing, or says what to correct. */
export function checkName(
  input: unknown,
  others: readonly { name: string }[],
  { thing, longest }: { thing: string; longest: number },
): { name: string } | { problem: string } {
  const name = typeof input === 'string' ? input.normalize('NFC').trim().replace(/\s+/g, ' ') : '';
  if (!name) return { problem: `Enter a name for the ${thing}.` };
  if (name.length > longest) {
    return { problem: `Shorten the name to ${longest} characters. It has ${name.length}.` };
  }
  const same = others.find((other) => nameKey(other.name) === nameKey(name));
  return same ? { problem: `${same.name} is already in the list.` } : { name };
}
